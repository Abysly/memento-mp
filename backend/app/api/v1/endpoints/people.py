import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models.person import Person
from app.models.orientation import PatientProfile
from app.services.face_detector import assert_face_detected
from app.schemas.person import (
    PersonCreate,
    PersonResponse,
    FamilyTreeResponse,
    FamilyTreeNode,
    FamilyTreeEdge,
)

router = APIRouter(prefix="/people", tags=["people"])

@router.get("/tree", response_model=FamilyTreeResponse)
def get_family_tree(db: Session = Depends(get_db)):
    """
    Returns structured nodes and edges for the Interactive Family Tree / Relationship Graph.
    Connects the patient (You) at the root/center to children, grandchildren, and companions.
    """
    db_people = db.query(Person).order_by(Person.generation.asc(), Person.id.asc()).all()
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()

    if not db_people and not profile:
        return FamilyTreeResponse(nodes=[], edges=[])

    patient_name = (profile.preferred_name or profile.full_name) if profile else "You"
    patient_avatar = profile.avatar_url if profile else None

    # 1. Root Patient Node
    patient_node = FamilyTreeNode(
        id="eleanor",
        name=f"{patient_name} (You)",
        relationship="Center of Our Family (You)",
        gender=profile.gender if profile else None,
        date_of_birth=profile.date_of_birth if profile else None,
        age=profile.age if profile else None,
        bio="You are safe, loved, and the warm anchor of our family. Everyone here cares for you deeply.",
        key_memories_summary="Decades of sweet family holidays and cherished moments.",
        photo_url=patient_avatar,
        phone_number=profile.emergency_contact_phone if profile else None,
        last_seen="Always at home with you",
        family_role="patient",
        generation=0,
        is_patient=True,
        x=450.0,
        y=50.0
    )

    nodes = [patient_node]
    edges = []

    # Track node positions dynamically
    gen1_people = [p for p in db_people if (p.generation == 1 or p.family_role in ("child", "nephew", "care_circle", "sibling", "parent"))]
    gen2_people = [p for p in db_people if (p.generation == 2 or p.family_role in ("grandchild", "grandparent"))]
    other_people = [p for p in db_people if p not in gen1_people and p not in gen2_people]

    # Layout Generation 1
    gen1_spacing = 260.0
    gen1_start_x = max(100.0, 450.0 - ((len(gen1_people) - 1) * gen1_spacing) / 2.0)

    gen1_x_map = {}
    for idx, person in enumerate(gen1_people):
        px = gen1_start_x + (idx * gen1_spacing)
        py = 240.0
        node_id = f"person-{person.id}"
        gen1_x_map[person.name] = (node_id, px)

        nodes.append(
            FamilyTreeNode(
                id=node_id,
                name=person.name,
                relationship=person.relationship,
                gender=person.gender,
                date_of_birth=person.date_of_birth,
                age=person.age,
                bio=person.bio,
                key_memories_summary=person.key_memories_summary,
                photo_url=person.photo_url,
                phone_number=person.phone_number,
                last_seen=person.last_seen,
                family_role=person.family_role or "family",
                generation=1,
                is_patient=False,
                x=px,
                y=py
            )
        )

        # Edge from Patient to Generation 1
        rel_type = "care_circle" if person.family_role == "care_circle" else "parent_child"
        edge_label = person.relationship.replace("Your ", "")
        edges.append(
            FamilyTreeEdge(
                id=f"edge-eleanor-{node_id}",
                source="eleanor",
                target=node_id,
                label=edge_label,
                relationship_type=rel_type
            )
        )

    # Layout Generation 2 (Grandchildren / Grandparents)
    gen2_spacing = 240.0
    gen2_start_x = 150.0
    for idx, person in enumerate(gen2_people):
        node_id = f"person-{person.id}"
        px = gen2_start_x + (idx * gen2_spacing)
        py = 440.0

        nodes.append(
            FamilyTreeNode(
                id=node_id,
                name=person.name,
                relationship=person.relationship,
                gender=person.gender,
                date_of_birth=person.date_of_birth,
                age=person.age,
                bio=person.bio,
                key_memories_summary=person.key_memories_summary,
                photo_url=person.photo_url,
                phone_number=person.phone_number,
                last_seen=person.last_seen,
                family_role=person.family_role or "grandchild",
                generation=2,
                is_patient=False,
                x=px,
                y=py
            )
        )

        # Find parent source
        parent_source_id = "eleanor"
        if person.related_to and person.related_to in gen1_x_map:
            parent_source_id = gen1_x_map[person.related_to][0]

        edges.append(
            FamilyTreeEdge(
                id=f"edge-{parent_source_id}-{node_id}",
                source=parent_source_id,
                target=node_id,
                label=person.relationship.replace("Your ", ""),
                relationship_type="grandparent_grandchild"
            )
        )

    # Other people (if any)
    for idx, person in enumerate(other_people):
        node_id = f"person-{person.id}"
        px = 800.0 + (idx * 200.0)
        py = 300.0
        nodes.append(
            FamilyTreeNode(
                id=node_id,
                name=person.name,
                relationship=person.relationship,
                gender=person.gender,
                date_of_birth=person.date_of_birth,
                age=person.age,
                bio=person.bio,
                key_memories_summary=person.key_memories_summary,
                photo_url=person.photo_url,
                phone_number=person.phone_number,
                last_seen=person.last_seen,
                family_role=person.family_role or "family",
                generation=1,
                is_patient=False,
                x=px,
                y=py
            )
        )
        edges.append(
            FamilyTreeEdge(
                id=f"edge-eleanor-{node_id}",
                source="eleanor",
                target=node_id,
                label=person.relationship.replace("Your ", ""),
                relationship_type="extended"
            )
        )

    return FamilyTreeResponse(
        patient_name=patient_name,
        nodes=nodes,
        edges=edges
    )

@router.get("/", response_model=List[PersonResponse])
def get_people(db: Session = Depends(get_db)):
    return db.query(Person).order_by(Person.id.asc()).all()

@router.get("/{person_id}", response_model=PersonResponse)
def get_person(person_id: int, db: Session = Depends(get_db)):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    return person

@router.post("/", response_model=PersonResponse)
def create_person(person_in: PersonCreate, db: Session = Depends(get_db)):
    from app.api.v1.endpoints.orientation import calculate_age_from_dob
    computed_age = person_in.age if person_in.age is not None else calculate_age_from_dob(person_in.date_of_birth)

    person = Person(
        name=person_in.name,
        relationship=person_in.relationship,
        gender=person_in.gender,
        date_of_birth=person_in.date_of_birth,
        age=computed_age,
        bio=person_in.bio,
        key_memories_summary=person_in.key_memories_summary,
        phone_number=person_in.phone_number,
        photo_url=person_in.photo_url,
        last_seen=person_in.last_seen,
        family_role=person_in.family_role or "family",
        related_to=person_in.related_to,
        generation=person_in.generation or 1
    )
    db.add(person)
    db.commit()
    db.refresh(person)
    return person

@router.delete("/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db)):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    db.delete(person)
    db.commit()
    return {"status": "deleted", "id": person_id}

@router.post("/upload-photo")
async def upload_person_photo(file: UploadFile = File(...)):
    """
    Upload a portrait photo for a loved one.
    Strictly verifies that a face is present, rejecting with HTTP 400 if no face is detected.
    """
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    content = await file.read()
    assert_face_detected(
        content,
        error_message="No face detected in the uploaded photo. Please upload a clear photo showing the person's face."
    )

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        ext = ".jpg"

    filename = f"person_{uuid.uuid4().hex[:12]}{ext}"
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
    upload_dir = os.path.join(base_dir, "ai_tests", "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, filename)

    with open(file_path, "wb") as f:
        f.write(content)

    return {
        "photo_url": f"/static/uploads/{filename}",
        "filename": filename
    }

