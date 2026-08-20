from copy import copy, deepcopy
from datetime import datetime, timedelta
import os

from bson.objectid import ObjectId
from dotenv import load_dotenv
from pymongo import MongoClient


load_dotenv()
MONGO_URI = os.getenv("MONGO_URI")


class InMemoryCursor(list):
    def sort(self, key, direction):
        reverse = direction == -1
        return InMemoryCursor(sorted(self, key=lambda item: item.get(key), reverse=reverse))


class InMemoryCollection:
    def __init__(self, rows=None):
        self.rows = rows or []

    def find_one(self, query):
        for row in self.rows:
            if self._matches(row, query):
                return copy.deepcopy(row)
        return None

    def insert_one(self, document):
        item = copy.deepcopy(document)
        item.setdefault("_id", ObjectId())
        self.rows.append(item)
        return type("InsertOneResult", (), {"inserted_id": item["_id"]})()

    def count_documents(self, query):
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
        for key, expected in query.items():
            actual = row.get(key)
            if isinstance(expected, dict):
                if "$gte" in expected and actual < expected["$gte"]:
                    return False
            elif actual != expected:
                return False
        return True


def use_demo_database(reason):
    print(f"MongoDB unavailable, using in-memory prototype data: {reason}")

    alumni = InMemoryCollection()
    jobs = InMemoryCollection([
        {
            "_id": ObjectId(),
            "title": "Frontend Developer Intern",
            "company": "CampusBridge Labs",
            "location": "Remote",
            "description": "Build polished student and alumni dashboards with HTML, CSS, JavaScript, and Flask APIs.",
            "postedBy": "demo",
            "postDate": datetime.now() - timedelta(days=2),
        },
        {
            "_id": ObjectId(),
            "title": "Data Analyst",
            "company": "Nexa Analytics",
            "location": "Bengaluru",
            "description": "Work with alumni mentors to turn placement and engagement data into useful insights.",
            "postedBy": "demo",
            "postDate": datetime.now() - timedelta(days=5),
        },
    ])
    events = InMemoryCollection([
        {
            "_id": ObjectId(),
            "title": "Alumni Career Night",
            "date": datetime.now() + timedelta(days=14),
            "location": "Main Auditorium",
            "description": "Meet seniors from engineering, product, design, and startup roles.",
            "postedBy": "demo",
            "postDate": datetime.now(),
        },
        {
            "_id": ObjectId(),
            "title": "Founders Roundtable",
            "date": datetime.now() + timedelta(days=30),
            "location": "Innovation Cell",
            "description": "A small-format meetup for alumni founders and students exploring startups.",
            "postedBy": "demo",
            "postDate": datetime.now(),
        },
    ])
    networking = InMemoryCollection([
        {
            "_id": ObjectId(),
            "fullName": "Priya Sharma",
            "graduationYear": "2018",
            "industry": "Software Engineering",
            "location": "Bengaluru",
            "interests": ["frontend", "mentorship", "startups"],
            "bio": "Senior frontend engineer helping students build production-ready portfolios.",
            "visibility": "public",
        },
        {
            "_id": ObjectId(),
            "fullName": "Rahul Mehta",
            "graduationYear": "2015",
            "industry": "Marketing",
            "location": "Mumbai",
            "interests": ["growth", "branding", "career advice"],
            "bio": "Growth lead mentoring alumni who want to move into product marketing.",
            "visibility": "public",
        },
    ])
    knowledge = InMemoryCollection([
        {
            "_id": ObjectId(),
            "title": "How to prepare for product interviews",
            "category": "Career",
            "content": "Break the interview into product sense, execution, analytics, and communication rounds.",
            "author": "Anjali Verma",
            "createdAt": datetime.now() - timedelta(days=1),
        },
        {
            "_id": ObjectId(),
            "title": "Webinar: Building your first startup team",
            "category": "Webinar",
            "content": "A practical session on finding co-founders, validating ideas, and talking to users.",
            "author": "Founders Club",
            "createdAt": datetime.now() - timedelta(days=4),
        },
    ])
    mentorship = InMemoryCollection([
        {
            "_id": ObjectId(),
            "mentorName": "Dr. Kavita Rao",
            "expertise": "Higher Studies",
            "availability": "Saturdays",
            "description": "Guidance for MS, PhD, scholarships, and research profiles.",
            "createdAt": datetime.now(),
        }
    ])
    achievements = InMemoryCollection([
        {
            "_id": ObjectId(),
            "name": "Amit Singh",
            "title": "Forbes 30 Under 30",
            "description": "Recognized for work in accessible education technology.",
            "year": "2026",
            "createdAt": datetime.now(),
        }
    ])
    giving = InMemoryCollection([
        {
            "_id": ObjectId(),
            "title": "Student Scholarship Fund",
            "goal": 500000,
            "raised": 185000,
            "description": "Support need-based scholarships for current students.",
            "createdAt": datetime.now(),
        }
    ])
    notifications = InMemoryCollection([
        {"_id": ObjectId(), "message": "New alumni career night announced.", "type": "event", "createdAt": datetime.now()},
        {"_id": ObjectId(), "message": "2 new career opportunities posted this week.", "type": "career", "createdAt": datetime.now()},
        {"_id": ObjectId(), "message": "Priya Sharma is available for mentorship.", "type": "networking", "createdAt": datetime.now()},
    ])
    privacy = InMemoryCollection()
    return alumni, jobs, events, networking, knowledge, mentorship, achievements, giving, notifications, privacy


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
    ) = use_demo_database(exc)
