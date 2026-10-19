from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models.person import Person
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
    Connects Eleanor Vance (You) at the root/center to children, grandchildren, and companions.
    """
    db_people = db.query(Person).order_by(Person.generation.asc(), Person.id.asc()).all()

    # 1. Root Patient Node (Eleanor)
    patient_node = FamilyTreeNode(
        id="eleanor",
        name="Eleanor Vance",
        relationship="Center of Our Family (You)",
        bio="You are safe, loved, and the warm anchor of our family. Everyone here loves and cares for you deeply.",
        key_memories_summary="Decades of sweet family holidays, baking apple pies, mountain tea walks, and watching everyone grow.",
        photo_url="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
        phone_number=None,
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
    gen1_people = [p for p in db_people if (p.generation == 1 or p.family_role in ("child", "nephew", "care_circle", "sibling"))]
    gen2_people = [p for p in db_people if (p.generation == 2 or p.family_role in ("grandchild",))]
    other_people = [p for p in db_people if p not in gen1_people and p not in gen2_people]

    # Layout Generation 1 (Children, Nephews, Care Circle)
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

        # Edge from Eleanor to Generation 1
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

    # Layout Generation 2 (Grandchildren branching from parents)
    gen2_spacing = 240.0
    # Group grandchildren by related_to parent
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
        elif "Sarah" in (person.related_to or "") and "Sarah Vance" in gen1_x_map:
            parent_source_id = gen1_x_map["Sarah Vance"][0]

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
        patient_name="Eleanor Vance",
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
    person = Person(
        name=person_in.name,
        relationship=person_in.relationship,
        bio=person_in.bio,
        key_memories_summary=person_in.key_memories_summary,
        phone_number=person_in.phone_number,
        photo_url=person_in.photo_url,
        last_seen=person_in.last_seen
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
