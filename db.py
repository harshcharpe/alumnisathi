from copy import copy, deepcopy
from datetime import datetime, timedelta
import os
import re

from bson.objectid import ObjectId
from dotenv import load_dotenv
from pymongo import MongoClient


load_dotenv()
MONGO_URI = os.getenv("MONGO_URI")


class InMemoryCursor(list):
    def sort(self, key, direction):
        reverse = direction == -1
        return InMemoryCursor(sorted(self, key=lambda item: item.get(key) or "", reverse=reverse))


class InMemoryCollection:
    def __init__(self, rows=None, name="collection"):
        self.rows = rows or []
        self.name = name

    def find_one(self, query):
        for row in self.rows:
            if self._matches(row, query):
                return deepcopy(row)
        return None

    def insert_one(self, document):
        item = deepcopy(document)
        item.setdefault("_id", ObjectId())
        self.rows.append(item)
        return type("InsertOneResult", (), {"inserted_id": item["_id"]})()

    def insert_many(self, documents):
        inserted_ids = []
        for document in documents:
            res = self.insert_one(document)
            inserted_ids.append(res.inserted_id)
        return type("InsertManyResult", (), {"inserted_ids": inserted_ids})()

    def count_documents(self, query=None):
        query = query or {}
        return len([row for row in self.rows if self._matches(row, query)])

    def find(self, query=None):
        query = query or {}
        return InMemoryCursor([deepcopy(row) for row in self.rows if self._matches(row, query)])

    def update_one(self, query, update, upsert=False):
        for row in self.rows:
            if self._matches(row, query):
                self._apply_update(row, update)
                return type("UpdateResult", (), {"matched_count": 1, "modified_count": 1})()
        if upsert:
            new_row = deepcopy(query)
            new_row.setdefault("_id", ObjectId())
            self._apply_update(new_row, update)
            self.rows.append(new_row)
            return type("UpdateResult", (), {"matched_count": 0, "modified_count": 1})()
        return type("UpdateResult", (), {"matched_count": 0, "modified_count": 0})()

    def _apply_update(self, row, update):
        for key, value in update.get("$set", {}).items():
            row[key] = value
        for key, value in update.get("$inc", {}).items():
            row[key] = row.get(key, 0) + value

    def _matches(self, row, query):
        if not query:
            return True
        for key, expected in query.items():
            if key == "$or":
                sub_matches = []
                for condition in expected:
                    cond_match = True
                    for sub_k, sub_v in condition.items():
                        actual_val = row.get(sub_k, "")
                        if isinstance(sub_v, re.Pattern):
                            if not sub_v.search(str(actual_val or "")):
                                cond_match = False
                                break
                        elif isinstance(sub_v, dict) and "$regex" in sub_v:
                            flags = re.IGNORECASE if sub_v.get("$options") == "i" else 0
                            if not re.search(sub_v["$regex"], str(actual_val or ""), flags):
                                cond_match = False
                                break
                        elif actual_val != sub_v:
                            cond_match = False
                            break
                    sub_matches.append(cond_match)
                if not any(sub_matches):
                    return False
                continue

            actual = row.get(key)
            if isinstance(expected, re.Pattern):
                if not expected.search(str(actual or "")):
                    return False
            elif isinstance(expected, dict):
                if "$gte" in expected and (actual is None or actual < expected["$gte"]):
                    return False
                if "$regex" in expected:
                    flags = re.IGNORECASE if expected.get("$options") == "i" else 0
                    if not re.search(expected["$regex"], str(actual or ""), flags):
                        return False
            elif actual != expected:
                return False
        return True


def initial_seed_data():
    now = datetime.now()
    return {
        "jobs": [
            {
                "title": "Frontend Developer (React / UI)",
                "company": "CampusBridge Labs",
                "location": "Bengaluru / Remote",
                "description": "Looking for an engineer to build modern, responsive web dashboards. Alumni referral guaranteed with fast-track interviews.",
                "postedBy": "Priya Sharma (Class of 2018)",
                "employmentType": "Full Time / Referral",
                "tags": ["Frontend", "React", "Verified Referral", "Tech"],
                "postDate": now - timedelta(days=2),
            },
            {
                "title": "Associate Software Engineer",
                "company": "Nexa Tech Solutions",
                "location": "Pune, India (Hybrid)",
                "description": "Openings for recent graduates with strong foundation in Python, data structures, and APIs. Direct hiring manager review.",
                "postedBy": "Rahul Verma (Class of 2020)",
                "employmentType": "Full Time",
                "tags": ["Python", "APIs", "Engineering", "Referral"],
                "postDate": now - timedelta(days=4),
            },
            {
                "title": "Product Operations Analyst",
                "company": "GrowthX Media",
                "location": "Gurugram, India",
                "description": "Join our core operations team analyzing platform metrics, user engagement, and partnership pipelines.",
                "postedBy": "Ananya Deshmukh (Class of 2019)",
                "employmentType": "Full Time",
                "tags": ["Product", "Analytics", "Operations"],
                "postDate": now - timedelta(days=7),
            },
        ],
        "networking": [
            {
                "fullName": "Priya Sharma",
                "graduationYear": "2018",
                "industry": "Software Engineering",
                "location": "Bengaluru, India",
                "interests": ["Frontend", "UI/UX", "Mentorship", "Startups"],
                "bio": "Senior Frontend Engineer @ CampusBridge. Passionate about helping students build production-ready projects and ace tech interviews.",
                "visibility": "public",
                "createdAt": now - timedelta(days=30),
            },
            {
                "fullName": "Rahul Verma",
                "graduationYear": "2020",
                "industry": "Cloud & DevOps",
                "location": "Pune, India",
                "interests": ["AWS", "Kubernetes", "CI/CD", "Open Source"],
                "bio": "DevOps Engineer working on high-throughput microservices. Happy to review resumes and provide referrals at Nexa.",
                "visibility": "public",
                "createdAt": now - timedelta(days=25),
            },
            {
                "fullName": "Ananya Deshmukh",
                "graduationYear": "2019",
                "industry": "Product Management",
                "location": "Mumbai, India",
                "interests": ["Product Strategy", "FinTech", "User Research"],
                "bio": "Product Lead at a FinTech startup. Mentoring students on product case studies, feature specs, and problem breakdown.",
                "visibility": "public",
                "createdAt": now - timedelta(days=20),
            },
        ],
        "knowledge": [
            {
                "title": "Cracking Tier-1 Tech Company Interviews: 90-Day Blueprint",
                "category": "Career Roadmap",
                "author": "Rahul Verma (Class of 2020)",
                "content": "A structured daily preparation plan covering core Data Structures, system architecture concepts, and behavioral storytelling.",
                "createdAt": now - timedelta(days=3),
            },
            {
                "title": "Modern Frontend Architecture & Micro-frontends in 2024",
                "category": "Tech Guide",
                "author": "Priya Sharma (Class of 2018)",
                "content": "Architectural insights on decoupling large web apps, managing shared design tokens, and boosting core web vitals.",
                "createdAt": now - timedelta(days=6),
            },
            {
                "title": "Webinar: Building Scalable Microservices with Python & Docker",
                "category": "Webinar",
                "author": "Founders Club",
                "content": "Key takeaways from our campus webinar on containerization, message brokers, and fault-tolerant cloud services.",
                "createdAt": now - timedelta(days=12),
            },
        ],
        "mentorship": [
            {
                "mentorName": "Priya Sharma",
                "expertise": "Frontend Architecture & React / JavaScript",
                "availability": "2 hrs / week (Weekends)",
                "description": "Offering code reviews, portfolio critique, and mock technical interviews for final-year students.",
                "createdAt": now - timedelta(days=10),
            },
            {
                "mentorName": "Dr. Kavita Rao",
                "expertise": "Higher Studies, MS & PhD Research",
                "availability": "Saturdays 4-6 PM",
                "description": "Guidance for MS, PhD admissions, scholarship statements, and writing impactful research profiles.",
                "createdAt": now - timedelta(days=8),
            },
            {
                "mentorName": "Aman Gupta",
                "expertise": "Startup Incubation & Pitching",
                "availability": "Flexible 1:1 Calls",
                "description": "Founder @ StudentFirst. Helping student founders validate problem statements, build MVPs, and connect with angel networks.",
                "createdAt": now - timedelta(days=5),
            },
        ],
        "achievements": [
            {
                "name": "Vikram Malhotra",
                "year": "2017",
                "title": "Forbes 30 Under 30 Asia Honoree",
                "description": "Recognized for building sustainable clean-energy battery technology deployed across 500+ rural microgrids.",
                "createdAt": now - timedelta(days=15),
            },
            {
                "name": "Dr. Neha Patel",
                "year": "2015",
                "title": "Published in IEEE Computer Society",
                "description": "Groundbreaking research on federated machine learning and privacy-preserving clinical diagnostics.",
                "createdAt": now - timedelta(days=10),
            },
        ],
        "giving": [
            {
                "title": "Meritorious Student Scholarship Fund 2024",
                "goal": 500000,
                "raised": 350000,
                "description": "Covering tuition and laptop expenses for 50 meritorious students facing economic hardships.",
                "createdAt": now - timedelta(days=20),
            },
            {
                "title": "AI & High-Performance Computing Lab Upgrade",
                "goal": 1000000,
                "raised": 780000,
                "description": "Equipping the campus computer science lab with GPU clusters for student AI research projects.",
                "createdAt": now - timedelta(days=14),
            },
        ],
        "notifications": [
            {
                "message": "CampusBridge Labs posted a new Frontend Developer role with internal referrals.",
                "type": "💼 Job Referral",
                "createdAt": now - timedelta(hours=1),
            },
            {
                "message": "Rahul Verma (Class of 2020) accepted your connection request.",
                "type": "🤝 Connection",
                "createdAt": now - timedelta(hours=3),
            },
            {
                "message": "Alumni Career Night starts in 3 days in the Main Auditorium.",
                "type": "📅 Upcoming Event",
                "createdAt": now - timedelta(days=1),
            },
        ],
        "events": [
            {
                "title": "Alumni Career Night 2024",
                "date": now + timedelta(days=14),
                "location": "Main Auditorium & Online Stream",
                "description": "Meet seniors from top engineering, product, design, and startup roles for direct hiring.",
                "postedBy": "Alumni Relations Office",
                "postDate": now,
            },
            {
                "title": "Alumni Founders & Innovators Roundtable",
                "date": now + timedelta(days=30),
                "location": "Innovation Cell, Campus",
                "description": "A high-impact networking session for alumni founders and aspiring student entrepreneurs.",
                "postedBy": "E-Cell Alumni",
                "postDate": now,
            },
        ],
        "chat": [
            {
                "channel": "alumni-lounge",
                "senderName": "Priya Sharma",
                "senderRole": "Class of 2018 • CampusBridge",
                "message": "Welcome to the Alumni Lounge! Drop your city or batch if you are open for coffee chats this week.",
                "createdAt": now - timedelta(minutes=45),
            },
            {
                "channel": "alumni-lounge",
                "senderName": "Rahul Verma",
                "senderRole": "Class of 2020 • Nexa Tech",
                "message": "Happy to review backend & DevOps resumes for final-year students today.",
                "createdAt": now - timedelta(minutes=18),
            },
            {
                "channel": "career-referrals",
                "senderName": "Ananya Deshmukh",
                "senderRole": "Class of 2019 • GrowthX",
                "message": "Our Product Operations Analyst role is still accepting referrals. Ping me or request from Career Hub!",
                "createdAt": now - timedelta(minutes=30),
            },
            {
                "channel": "mentors-desk",
                "senderName": "Dr. Kavita Rao",
                "senderRole": "Research & MS/PhD Mentor",
                "message": "SOP review slots are open for Saturday 4–6 PM. Book via the 1:1 Mentorship tab.",
                "createdAt": now - timedelta(minutes=25),
            },
        ],
        "bookings": [
            {
                "mentorName": "Priya Sharma",
                "expertise": "Frontend Architecture & React",
                "slot": "Sat, 11:00 AM IST",
                "topic": "Portfolio & UI System Review",
                "status": "Confirmed",
                "createdAt": now - timedelta(days=1),
            },
            {
                "mentorName": "Dr. Kavita Rao",
                "expertise": "Higher Studies & MS Admissions",
                "slot": "Sun, 4:30 PM IST",
                "topic": "Statement of Purpose Walkthrough",
                "status": "Pending",
                "createdAt": now - timedelta(hours=5),
            },
        ],
    }


def seed_database_if_empty(collections_dict):
    """Populates MongoDB or in-memory collections with modern data matching the frontend if empty."""
    seed_data = initial_seed_data()
    for col_key, items in seed_data.items():
        target_collection = collections_dict.get(col_key)
        if target_collection is not None:
            try:
                if target_collection.count_documents({}) == 0:
                    target_collection.insert_many(deepcopy(items))
                    print(f"Database Seeded: Successfully added {len(items)} items to '{col_key}'.")
            except Exception as e:
                print(f"Notice during seeding '{col_key}': {e}")


def use_demo_database(reason):
    print(f"MongoDB unavailable, using in-memory prototype data: {reason}")
    seed_data = initial_seed_data()

    alumni = InMemoryCollection(name="alumni")
    jobs = InMemoryCollection([deepcopy(x) for x in seed_data["jobs"]], name="jobs")
    events = InMemoryCollection([deepcopy(x) for x in seed_data["events"]], name="events")
    networking = InMemoryCollection([deepcopy(x) for x in seed_data["networking"]], name="networking")
    knowledge = InMemoryCollection([deepcopy(x) for x in seed_data["knowledge"]], name="knowledge")
    mentorship = InMemoryCollection([deepcopy(x) for x in seed_data["mentorship"]], name="mentorship")
    achievements = InMemoryCollection([deepcopy(x) for x in seed_data["achievements"]], name="achievements")
    giving = InMemoryCollection([deepcopy(x) for x in seed_data["giving"]], name="giving")
    notifications = InMemoryCollection([deepcopy(x) for x in seed_data["notifications"]], name="notifications")
    privacy = InMemoryCollection(name="privacy")
    referrals = InMemoryCollection(name="referrals")
    chat = InMemoryCollection([deepcopy(x) for x in seed_data["chat"]], name="chat")
    bookings = InMemoryCollection([deepcopy(x) for x in seed_data["bookings"]], name="bookings")

    return (
        alumni,
        jobs,
        events,
        networking,
        knowledge,
        mentorship,
        achievements,
        giving,
        notifications,
        privacy,
        referrals,
        chat,
        bookings,
    )


try:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
    db = client.get_database()
    client.admin.command("ping")
    print("Successfully connected to MongoDB.")

    alumni_collection = db.alumni
    jobs_collection = db.jobs
    events_collection = db.events
    networking_collection = db.networking
    knowledge_collection = db.knowledge
    mentorship_collection = db.mentorship
    achievements_collection = db.achievements
    giving_collection = db.giving
    notifications_collection = db.notifications
    privacy_collection = db.privacy
    referrals_collection = db.referrals
    chat_collection = db.chat
    bookings_collection = db.bookings

    # Automatically seed empty collections with frontend-matching documents
    seed_database_if_empty({
        "jobs": jobs_collection,
        "networking": networking_collection,
        "knowledge": knowledge_collection,
        "mentorship": mentorship_collection,
        "achievements": achievements_collection,
        "giving": giving_collection,
        "notifications": notifications_collection,
        "events": events_collection,
        "chat": chat_collection,
        "bookings": bookings_collection,
    })

except Exception as exc:
    (
        alumni_collection,
        jobs_collection,
        events_collection,
        networking_collection,
        knowledge_collection,
        mentorship_collection,
        achievements_collection,
        giving_collection,
        notifications_collection,
        privacy_collection,
        referrals_collection,
        chat_collection,
        bookings_collection,
    ) = use_demo_database(exc)
