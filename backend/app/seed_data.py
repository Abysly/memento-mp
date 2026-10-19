from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.models.memory import Memory
from app.models.person import Person
from app.models.orientation import PatientProfile, DailyRoutine
from app.models.location import Location, Geofence
from app.models.medication import Medication, MedicationLog

def seed_database(db: Session):
    # 1. Seed Patient Profiles
    if db.query(PatientProfile).count() == 0:
        profile1 = PatientProfile(
            full_name="Eleanor Vance",
            preferred_name="Eleanor",
            home_address="Maplewood Cottage, Room 14B, Seattle, WA",
            room_details="Corner room overlooking the maple tree and bird feeder",
            emergency_contact_name="Sarah Vance",
            emergency_contact_phone="(555) 234-5678",
            emergency_contact_relation="Daughter",
            caregiver_note="Good morning Eleanor! Today is a bright and beautiful day. Sarah is coming to visit at 2:00 PM with your favorite chamomile tea. You are safe, loved, and at home.",
            avatar_url="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
            diagnosis_stage="Mild Cognitive Shift",
            is_active=True,
            enabled_features='{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}'
        )
        profile2 = PatientProfile(
            full_name="Robert Vance",
            preferred_name="Bob",
            home_address="Sunnybrook Manor, Suite 204, Seattle, WA",
            room_details="South-facing balcony with workshop bench",
            emergency_contact_name="Sarah Vance",
            emergency_contact_phone="(555) 234-5678",
            emergency_contact_relation="Daughter",
            caregiver_note="Hello Bob! It's a peaceful morning. Remember your favorite jazz record is right on the player stand.",
            avatar_url="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
            diagnosis_stage="Early Stage Memory Support",
            is_active=False,
            enabled_features='{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}'
        )
        db.add(profile1)
        db.add(profile2)
        db.commit()
    elif db.query(PatientProfile).count() == 1:
        # Add secondary profile if only one profile exists
        existing = db.query(PatientProfile).first()
        if not existing.avatar_url:
            existing.avatar_url = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80"
        if not existing.emergency_contact_relation:
            existing.emergency_contact_relation = "Daughter"
        if existing.is_active is None:
            existing.is_active = True
        profile2 = PatientProfile(
            full_name="Robert Vance",
            preferred_name="Bob",
            home_address="Sunnybrook Manor, Suite 204, Seattle, WA",
            room_details="South-facing balcony with workshop bench",
            emergency_contact_name="Sarah Vance",
            emergency_contact_phone="(555) 234-5678",
            emergency_contact_relation="Daughter",
            caregiver_note="Hello Bob! It's a peaceful morning. Remember your favorite jazz record is right on the player stand.",
            avatar_url="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
            diagnosis_stage="Early Stage Memory Support",
            is_active=False,
            enabled_features='{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}'
        )
        db.add(profile2)
        db.commit()

    # 2. Seed Daily Routines
    if db.query(DailyRoutine).count() == 0:
        routines = [
            DailyRoutine(
                time_str="8:30 AM",
                title="Morning Breakfast & Vitamin Care",
                description="Enjoy warm oatmeal with blueberries in the sunlit dining room",
                completed=True,
                order=1
            ),
            DailyRoutine(
                time_str="10:30 AM",
                title="Garden Walk & Bird Watching",
                description="Stroll along the lavender path and check on the hummingbirds",
                completed=True,
                order=2
            ),
            DailyRoutine(
                time_str="2:00 PM",
                title="Afternoon Tea with Daughter Sarah",
                description="Sarah is visiting to share chamomile tea and look through photo albums",
                completed=False,
                order=3
            ),
            DailyRoutine(
                time_str="5:00 PM",
                title="Calming Music & Gentle Reminiscence",
                description="Listen to soft classical favorites in your cozy armchair",
                completed=False,
                order=4
            ),
            DailyRoutine(
                time_str="7:30 PM",
                title="Evening Relaxation & Bedtime Routine",
                description="Warm milk, dim soothing lights, and reading a favorite chapter",
                completed=False,
                order=5
            )
        ]
        db.add_all(routines)

    # 3. Seed Familiar People (including Abhijith and Hari from repo images!)
    if db.query(Person).count() == 0:
        people = [
            Person(
                name="Sarah Vance",
                relationship="Your Daughter & Caregiver",
                bio="Your devoted daughter who lives nearby in Seattle. She has your kind smile and works as a landscape architect.",
                key_memories_summary="Loves baking apple pies with you, bringing fresh flowers, and visiting every Tuesday and Saturday.",
                phone_number="(555) 234-5678",
                photo_url="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
                last_seen="Yesterday afternoon",
                family_role="child",
                related_to="Eleanor Vance",
                generation=1
            ),
            Person(
                name="Abhijith",
                relationship="Your Grandson",
                bio="Your enthusiastic grandson. He is brilliant with technology and computers, and always brings warmth, jokes, and treats when visiting.",
                key_memories_summary="Walked through Munnar with you, helped set up your audio music player, and loves family tea time.",
                phone_number="(555) 432-8765",
                photo_url="/static/known_faces/abhijith.jpeg",
                last_seen="Last weekend",
                family_role="grandchild",
                related_to="Sarah Vance",
                generation=2
            ),
            Person(
                name="Hari",
                relationship="Your Nephew & Dear Companion",
                bio="Your cheerful nephew who loves nature photography and travel. Always brings joy, patience, and wonderful outdoor stories.",
                key_memories_summary="Took scenic photos with you on your trip, always checks up on your comfort and smiles.",
                phone_number="(555) 876-1234",
                photo_url="/static/known_faces/hari.jpeg",
                last_seen="Two weeks ago",
                family_role="nephew",
                related_to="Eleanor Vance",
                generation=1
            ),
            Person(
                name="Maya Vance",
                relationship="Your Granddaughter",
                bio="Your 12-year-old granddaughter. She is artistic, bubbly, and loves showing you her watercolor paintings.",
                key_memories_summary="Painted the framed watercolor painting of hummingbirds hanging next to your reading chair.",
                phone_number="(555) 345-6789",
                photo_url="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80",
                last_seen="Sunday morning",
                family_role="grandchild",
                related_to="Sarah Vance",
                generation=2
            ),
            Person(
                name="Dr. Linda Evans",
                relationship="Your Primary Care Physician",
                bio="Your trusted doctor for over 10 years. Known for her gentle bedside manner, attentive care, and calming presence.",
                key_memories_summary="Always praises how well you care for your plants and ensures your comfort every month.",
                phone_number="(555) 998-0011",
                photo_url="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80",
                last_seen="Last month",
                family_role="care_circle",
                related_to="Eleanor Vance",
                generation=1
            )
        ]
        db.add_all(people)
        db.commit()
    else:
        # Ensure existing people have tree metadata populated
        role_map = {
            "Sarah Vance": ("child", "Eleanor Vance", 1),
            "Abhijith": ("grandchild", "Sarah Vance", 2),
            "Hari": ("nephew", "Eleanor Vance", 1),
            "Maya Vance": ("grandchild", "Sarah Vance", 2),
            "Dr. Linda Evans": ("care_circle", "Eleanor Vance", 1),
        }
        for person in db.query(Person).all():
            if person.name in role_map and (person.family_role is None or person.generation is None):
                role, parent, gen = role_map[person.name]
                person.family_role = role
                person.related_to = parent
                person.generation = gen
        db.commit()

    # 4. Seed Rich Memories
    # Check if we only have the default test memories
    existing_memories_count = db.query(Memory).count()
    if existing_memories_count <= 2:
        # Clear default simple test entries or add rich memories
        rich_memories = [
            Memory(
                title="A Peaceful Afternoon at Munnar Hills",
                description="A serene afternoon walk surrounded by lush green tea hills and cool mountain breeze.",
                ai_story="You were taking a slow, peaceful stroll along the rolling tea terraces in Munnar. Abhijith and Hari were walking alongside you, sharing warm tea and laughing. You remarked on how fresh the cool mountain air felt, and Hari took photos of the sun peeking through the clouds. It was a day filled with laughter, tranquility, and family bond.",
                date_occurred="August 2026",
                era="Recent",
                location="Munnar, Kerala",
                category="Travel",
                image_url="/static/test_images/WhatsApp Image 2026-08-27 at 11.14.18 AM.jpeg",
                tagged_people="Abhijith, Hari",
                emotions="Peaceful, Joyful, Serene"
            ),
            Memory(
                title="Baking Homemade Apple Pie with Sarah",
                description="The sweet scent of cinnamon and warm apples filled the entire house on a crisp autumn Saturday.",
                ai_story="You and your daughter Sarah wore matching flour-dusted aprons. Sarah was helping you roll out the buttery pie crust, laughing whenever flour got on the tip of her nose. You taught her your secret family recipe: adding a pinch of freshly grated nutmeg and wildflower honey. That pie was baked to golden perfection, and you both enjoyed a warm slice with vanilla ice cream while watching the autumn leaves dance outside.",
                date_occurred="Autumn 1994",
                era="Family Years",
                location="Maplewood Kitchen",
                category="Family",
                image_url="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
                tagged_people="Sarah Vance",
                emotions="Warm, Loving, Nostalgic"
            ),
            Memory(
                title="College Graduation Under the Cherry Blossoms",
                description="Receiving your degree in Literature under the blooming cherry blossom trees at UW.",
                ai_story="It was a sparkling sunny afternoon in Seattle. The university quad was filled with pink cherry blossom petals gently dancing in the breeze. You were wearing your dark graduation cap and gown, holding your diploma ribbon with so much pride. Your parents were in the front row cheering with joyful tears. You felt ready to inspire the world with stories.",
                date_occurred="June 1974",
                era="Youth & College",
                location="University of Washington, Seattle",
                category="Milestones",
                image_url="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80",
                tagged_people="Eleanor Vance",
                emotions="Proud, Hopeful, Triumphant"
            ),
            Memory(
                title="Wedding Day by the Puget Sound",
                description="Exchanging vows overlooking the shimmering blue waters of Puget Sound with loved ones all around.",
                ai_story="You were wearing an elegant lace gown adorned with small white freesia flowers. The ocean breeze was warm and gentle. As the sun began to dip behind the Olympic mountains, Arthur took your hand and whispered how grateful he was to build a life with you. The sound of acoustic guitars and soft waves serenaded everyone into the evening.",
                date_occurred="September 1978",
                era="Youth & College",
                location="Bainbridge Island, WA",
                category="Milestones",
                image_url="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
                tagged_people="Arthur Vance, Sarah Vance",
                emotions="Romantic, Blissful, Cherished"
            ),
            Memory(
                title="Blooming Golden Sunflowers with Little Maya",
                description="Harvesting cheerful yellow sunflowers with your granddaughter Maya on a bright summer morning.",
                ai_story="You were wearing your wide-brim straw hat, gently guiding Maya's hands as she held the garden shears. She marveled at how the sunflowers were taller than both of you! You cut three giant sunflowers and put them in a ceramic blue vase on the breakfast table, where their golden petals caught the morning light for weeks.",
                date_occurred="July 2025",
                era="Recent",
                location="Maplewood Cottage Garden",
                category="Daily Joy",
                image_url="https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=800&q=80",
                tagged_people="Maya Vance, Sarah Vance",
                emotions="Calm, Delighted, Peaceful"
            )
        ]
        db.add_all(rich_memories)

    # 5. Seed Home Geofence
    if db.query(Geofence).count() == 0:
        home_geo = Geofence(
            user_id="eleanor",
            center_latitude=47.6205,
            center_longitude=-122.3493,
            radius_meters=600.0,
            zone_name="Home - Maplewood Cottage, Seattle",
            is_active=True
        )
        db.add(home_geo)

    # 6. Seed Historical Locations for Journey Map & Timeline
    if db.query(Location).count() == 0:
        now = datetime.utcnow()
        yesterday = now - timedelta(days=1)
        history_points = [
            # Yesterday's chronological journey
            Location(
                user_id="eleanor",
                latitude=47.6205,
                longitude=-122.3493,
                address="Maplewood Cottage (Home)",
                timestamp=yesterday.replace(hour=9, minute=30, second=0)
            ),
            Location(
                user_id="eleanor",
                latitude=47.6220,
                longitude=-122.3480,
                address="Lavender Path Garden",
                timestamp=yesterday.replace(hour=10, minute=45, second=0)
            ),
            Location(
                user_id="eleanor",
                latitude=47.6238,
                longitude=-122.3462,
                address="Queen Anne Hill Tea Room",
                timestamp=yesterday.replace(hour=13, minute=15, second=0)
            ),
            Location(
                user_id="eleanor",
                latitude=47.6212,
                longitude=-122.3478,
                address="Maple Street Tree Canopy",
                timestamp=yesterday.replace(hour=15, minute=30, second=0)
            ),
            Location(
                user_id="eleanor",
                latitude=47.6205,
                longitude=-122.3493,
                address="Maplewood Cottage (Home)",
                timestamp=yesterday.replace(hour=17, minute=0, second=0)
            ),
            # Today's active location
            Location(
                user_id="eleanor",
                latitude=47.6208,
                longitude=-122.3490,
                address="Sunlit Porch, Maplewood Cottage",
                timestamp=now.replace(hour=10, minute=0, second=0)
            ),
        ]
        db.add_all(history_points)

    # 6. Seed Eleanor's Daily Medications
    if db.query(Medication).count() == 0:
        meds = [
            Medication(
                name="Donepezil (Aricept)",
                purpose="Memory & Cognitive Clarity",
                dosage="10 mg",
                pill_type="tablet",
                pill_color="white",
                time_of_day="Morning",
                scheduled_time="8:30 AM",
                with_food=True,
                instructions="Take 1 small round white tablet after breakfast with warm water.",
                prescribed_by="Dr. Linda Evans",
                is_active=True
            ),
            Medication(
                name="Metoprolol Succinate",
                purpose="Heart & Blood Pressure Health",
                dosage="25 mg",
                pill_type="tablet",
                pill_color="blue",
                time_of_day="Morning",
                scheduled_time="8:30 AM",
                with_food=True,
                instructions="Take 1 small oval blue tablet with your morning meal.",
                prescribed_by="Dr. Linda Evans",
                is_active=True
            ),
            Medication(
                name="Vitamin D3 & Calcium",
                purpose="Bone Strength & Vitality",
                dosage="1000 IU",
                pill_type="capsule",
                pill_color="yellow",
                time_of_day="Afternoon",
                scheduled_time="1:00 PM",
                with_food=True,
                instructions="Take 1 golden oval capsule during or after lunch.",
                prescribed_by="Dr. Linda Evans",
                is_active=True
            ),
            Medication(
                name="Magnesium Glycinate & Chamomile",
                purpose="Gentle Muscle Relaxation & Sleep",
                dosage="200 mg",
                pill_type="capsule",
                pill_color="pink",
                time_of_day="Bedtime",
                scheduled_time="8:45 PM",
                with_food=False,
                instructions="Take 1 gentle capsule 30 minutes before sleep with half a cup of water.",
                prescribed_by="Dr. Linda Evans",
                is_active=True
            )
        ]
        db.add_all(meds)

    db.commit()
