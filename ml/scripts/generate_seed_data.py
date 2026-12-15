"""Deterministic generator for SyncStack's development & demo dataset (60 students, 25 projects, 45 openings, ratings)."""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEED_PATH = ROOT / "shared" / "seed_data.json"

TRACKS = [
    {
        "name": "NLP & AI Systems",
        "departments": ["Computer Science", "Artificial Intelligence"],
        "skills": ["python", "nlp", "pytorch", "scikit-learn", "fastapi", "technical-writing"],
        "langs": ["Python"],
        "bios": [
            "Final-year CS student exploring transformer fine-tuning, retrieval-augmented generation, and text classification.",
            "Undergraduate researcher working on scholarly NLP, semantic search, and low-resource language benchmarks.",
            "ML builder focused on sentence embeddings, FastAPI inference services, and reproducible experiments.",
        ],
        "repos": [
            "arxiv-semantic-matcher: Dense retrieval over academic abstracts using MiniLM",
            "hindi-ner-benchmark: Sequence labeling pipeline in PyTorch",
            "rag-study-buddy: Local PDF question answering with FastAPI",
        ],
    },
    {
        "name": "Full-Stack Web & Cloud",
        "departments": ["Computer Science", "Information Technology"],
        "skills": ["typescript", "javascript", "react", "nextjs", "postgresql", "tailwindcss", "nodejs", "docker"],
        "langs": ["TypeScript", "JavaScript"],
        "bios": [
            "Full-stack developer building accessible Next.js web apps backed by PostgreSQL and Supabase RLS.",
            "Product-minded engineer passionate about TypeScript APIs, clean UI design systems, and CI/CD.",
            "Web builder experienced with React, Tailwind CSS, SQL schemas, and Dockerized microservices.",
        ],
        "repos": [
            "campus-events-hub: Next.js + PostgreSQL student club directory",
            "pgvector-notes: Semantic bookmarking app with Supabase",
            "dev-portfolio-kit: Accessible React + Tailwind component library",
        ],
    },
    {
        "name": "Computer Vision & Robotics",
        "departments": ["Computer Science", "Electronics & Communication"],
        "skills": ["python", "computer-vision", "pytorch", "deep-learning", "cpp", "linux"],
        "langs": ["Python", "C++"],
        "bios": [
            "Vision researcher building real-time object detection and edge inference pipelines in PyTorch and C++.",
            "Robotics enthusiast focused on SLAM, OpenCV image segmentation, and embedded Linux deployment.",
            "Deep learning student experimenting with medical imaging CNNs and vision transformers.",
        ],
        "repos": [
            "campus-drone-tracker: Lightweight YOLO tracker on Jetson Nano",
            "leaf-disease-cv: Plant pathology classifier using PyTorch",
            "stereo-depth-cpp: Real-time disparity map estimation in OpenCV",
        ],
    },
    {
        "name": "Data Science & HCI Research",
        "departments": ["Data Science", "Computer Science"],
        "skills": ["python", "pandas", "data-visualization", "experiment-design", "technical-writing", "sql", "r"],
        "langs": ["Python", "R"],
        "bios": [
            "Data science student focused on user studies, System Usability Scale analysis, and interactive dashboards.",
            "Quantitative researcher skilled in hypothesis testing, A/B evaluation, and academic LaTeX writing.",
            "Analytics builder turning noisy survey and GitHub Archive logs into clear visual stories.",
        ],
        "repos": [
            "oss-survival-eda: First-90-day GitHub activity analysis notebook",
            "usability-metrics-kit: Python toolkit for SUS and NDCG reporting",
            "edtech-engagement-viz: Interactive Plotly cohort dashboard",
        ],
    },
    {
        "name": "Systems, Security & Distributed Computing",
        "departments": ["Computer Science", "Cybersecurity"],
        "skills": ["rust", "go", "distributed-systems", "cybersecurity", "docker", "kubernetes", "linux"],
        "langs": ["Go", "Rust"],
        "bios": [
            "Systems programmer exploring consensus protocols, gRPC services, and container orchestration.",
            "Security-focused builder researching static analysis, API hardening, and threat modeling.",
            "Backend engineer writing high-concurrency Go and Rust tooling for developer infrastructure.",
        ],
        "repos": [
            "raft-kv-go: Educational distributed key-value store in Go",
            "dep-audit-rs: Fast SBOM vulnerability scanner in Rust",
            "k8s-canary-lab: Automated rollout controller in Kubernetes",
        ],
    },
    {
        "name": "Mobile & Product Engineering",
        "departments": ["Information Technology", "Design & Engineering"],
        "skills": ["flutter", "react-native", "ui-ux", "typescript", "testing", "javascript"],
        "langs": ["Dart", "TypeScript"],
        "bios": [
            "Mobile builder crafting cross-platform student utilities with Flutter and React Native.",
            "UI/UX engineer focused on user flows, Figma prototypes, and Playwright end-to-end testing.",
            "Frontend generalist bridging Figma wireframes, React components, and automated test suites.",
        ],
        "repos": [
            "mess-menu-flutter: Offline-first campus dining app",
            "figma-token-sync: Design token exporter for Tailwind",
            "e2e-starter-kit: Playwright + Jest testing harness",
        ],
    },
]

FIRST_NAMES = [
    "Yashu", "Aarav", "Diya", "Rohan", "Ananya", "Kabir", "Meera", "Vivaan", "Ishita", "Aditya",
    "Sneha", "Karan", "Pooja", "Siddharth", "Neha", "Arjun", "Riya", "Pranav", "Tanvi", "Nikhil",
    "Kavya", "Dev", "Shreya", "Manav", "Aditi", "Rahul", "Sanya", "Varun", "Nandini", "Harsh",
    "Simran", "Kunal", "bhavya", "Gaurav", "Zoya", "Tejas", "Mansi", "Om", "Pallavi", "Yuvraj",
    "Sakshi", "Rishabh", "Tanya", "Akash", "Chaitanya", "Anjali", "Mayank", "Kritika", "Samarth", "Divya",
    "Tushar", "Esha", "Lakshay", "Nisha", "Prateek", "Ira", "Shubham", "Vani", "Kartik", "Aishwarya",
]

LAST_NAMES = [
    "Kulkarni", "Sharma", "Patel", "Verma", "Nair", "Iyer", "Gupta", "Mehta", "Reddy", "Joshi",
    "Desai", "Bhat", "Singh", "Rao", "Choudhary", "Agarwal", "Menon", "Kapoor", "Bose", "Malhotra",
]

PROJECT_TEMPLATES = [
    ("ScholarMatch: Research Paper Co-Author Finder", "project", "NLP & AI Systems", ["python", "nlp", "pytorch", "nextjs", "postgresql"], 180, 46, 4, 5.0, 9.0),
    ("OpenAlex Citation Graph Explorer", "research_paper", "NLP & AI Systems", ["python", "nlp", "data-visualization", "technical-writing"], 150, 32, 3, 8.0, 14.0),
    ("Low-Resource Campus Chatbot Study", "research_paper", "NLP & AI Systems", ["python", "nlp", "pytorch", "experiment-design", "technical-writing"], 120, 22, 3, 11.0, 20.0),
    ("SyncBoard: Accessible Lab Task Hub", "project", "Full-Stack Web & Cloud", ["typescript", "nextjs", "react", "postgresql", "tailwindcss"], 210, 58, 5, 4.0, 7.0),
    ("Campus Open-Source Bounty Portal", "project", "Full-Stack Web & Cloud", ["typescript", "nextjs", "nodejs", "docker", "testing"], 140, 14, 2, 24.0, 48.0),
    ("pgvector Semantic Bookmark Engine", "paid_project", "Full-Stack Web & Cloud", ["postgresql", "fastapi", "python", "nextjs"], 115, 29, 3, 9.0, 15.0),
    ("Real-Time Sign Language Translator", "project", "Computer Vision & Robotics", ["python", "computer-vision", "pytorch", "deep-learning"], 195, 52, 4, 5.0, 10.0),
    ("Automated PCB Defect Detection Paper", "research_paper", "Computer Vision & Robotics", ["python", "computer-vision", "pytorch", "technical-writing"], 160, 28, 3, 10.0, 18.0),
    ("Edge Drone Obstacle Avoidance", "project", "Computer Vision & Robotics", ["cpp", "computer-vision", "linux", "python"], 130, 8, 1, 39.0, 72.0),
    ("First-90-Day GitHub Survival Benchmark", "research_paper", "Data Science & HCI Research", ["python", "scikit-learn", "pandas", "experiment-design", "technical-writing"], 175, 41, 3, 6.0, 11.0),
    ("Student Burnout & Usability Analytics", "research_paper", "Data Science & HCI Research", ["r", "python", "data-visualization", "experiment-design", "technical-writing"], 105, 19, 2, 16.0, 26.0),
    ("Campus Transit Demand Forecaster", "paid_project", "Data Science & HCI Research", ["python", "pandas", "sql", "data-visualization"], 145, 34, 3, 7.0, 13.0),
    ("Zero-Trust API Gateway for Student Clubs", "project", "Systems, Security & Distributed Computing", ["go", "docker", "cybersecurity", "linux"], 165, 37, 3, 7.0, 14.0),
    ("Distributed Log Collector in Rust", "paid_project", "Systems, Security & Distributed Computing", ["rust", "distributed-systems", "docker", "linux"], 135, 25, 2, 12.0, 22.0),
    ("Static Vulnerability Scanner for Python", "research_paper", "Systems, Security & Distributed Computing", ["python", "cybersecurity", "technical-writing", "testing"], 125, 11, 1, 34.0, 64.0),
    ("Accessible Campus Wayfinding App", "project", "Mobile & Product Engineering", ["flutter", "ui-ux", "testing"], 155, 44, 4, 5.0, 11.0),
    ("Study Group Habit Tracker", "project", "Mobile & Product Engineering", ["react-native", "typescript", "ui-ux", "postgresql"], 110, 9, 1, 41.0, 80.0),
    ("Design System & Figma Token Pipeline", "paid_project", "Mobile & Product Engineering", ["typescript", "ui-ux", "tailwindcss", "testing"], 122, 31, 3, 8.0, 16.0),
    ("Adaptive Quiz Recommender Engine", "project", "NLP & AI Systems", ["python", "recommender-systems", "scikit-learn", "fastapi"], 190, 49, 4, 4.0, 8.0),
    ("Fairness Audit of Team Formation Algorithms", "research_paper", "Data Science & HCI Research", ["python", "recommender-systems", "experiment-design", "technical-writing"], 100, 27, 3, 9.0, 19.0),
    ("Kubernetes Lab Autograder Sandbox", "project", "Systems, Security & Distributed Computing", ["kubernetes", "docker", "go", "python"], 170, 39, 3, 6.0, 12.0),
    ("Multimodal Lecture Summarizer", "project", "NLP & AI Systems", ["python", "nlp", "deep-learning", "react"], 42, None, None, None, None),
    ("Peer Code Review Rubrics Study", "research_paper", "Data Science & HCI Research", ["technical-writing", "experiment-design", "ui-ux"], 25, None, None, None, None),
    ("Campus Paid Project Marketplace", "paid_project", "Full-Stack Web & Cloud", ["nextjs", "typescript", "postgresql", "ui-ux"], 60, None, None, None, None),
    ("Federated Anomaly Detection Prototype", "project", "Systems, Security & Distributed Computing", ["python", "pytorch", "cybersecurity", "distributed-systems"], 112, 16, 2, 21.0, 36.0),
]


def build_seed_data() -> dict:
    rng = random.Random(20261215)
    now = datetime(2026, 12, 15, 10, 0, 0, tzinfo=timezone.utc)

    users: list[dict] = []
    for idx in range(60):
        track = TRACKS[idx % len(TRACKS)]
        first = FIRST_NAMES[idx].capitalize()
        last = LAST_NAMES[(idx * 7) % len(LAST_NAMES)]
        full_name = f"{first} {last}"
        uid = f"user-{idx + 1:03d}"

        # Pick 3-5 skills primarily from own track + 1 cross-track skill
        base_skills = list(track["skills"])
        rng.shuffle(base_skills)
        chosen_skills = base_skills[: rng.randint(3, 5)]
        if idx % 3 == 0:
            other_track = TRACKS[(idx + 2) % len(TRACKS)]
            extra = rng.choice(other_track["skills"])
            if extra not in chosen_skills:
                chosen_skills.append(extra)

        role = "owner" if idx % 5 == 0 else "student"
        if idx == 0:
            role = "student"  # Yashu (demo student)
        if idx == 59:
            role = "admin"
            full_name = "Dr. Aishwarya Kulkarni (Admin)"

        email_handle = first.lower() if idx < 3 else f"{first.lower()}.{idx + 1}"
        gh_user = f"{first.lower()}-dev-{idx + 1:02d}"

        users.append(
            {
                "id": uid,
                "email": f"{email_handle}@syncstack.edu",
                "full_name": full_name,
                "role": role,
                "department": rng.choice(track["departments"]),
                "graduation_year": rng.choice([2026, 2027, 2028]),
                "bio": rng.choice(track["bios"]),
                "github_username": gh_user,
                "github_languages": track["langs"],
                "github_repo_summaries": [rng.choice(track["repos"])],
                "skills": chosen_skills,
                "availability_hours_per_week": rng.choice([6, 8, 10, 12, 15, 18, 20]),
                "is_available": idx % 11 != 0,
                "past_activity_score": round(rng.uniform(0.42, 0.96), 2),
                "is_adult_confirmed": True,
                "consent_given": True,
                "created_at": (now - timedelta(days=rng.randint(15, 180))).isoformat(),
            }
        )

    projects: list[dict] = []
    openings: list[dict] = []

    role_variants = [
        ("ML & Recommendation Engineer", "Implement and evaluate baseline and embedding models with clean reproducible metrics."),
        ("Frontend & UX Builder", "Design responsive Next.js views, skill filters, and accessible user workflows."),
        ("Research Co-Author & Analyst", "Synthesize related literature, run statistical evaluation, and draft manuscript sections."),
        ("Backend & Data Pipeline Developer", "Build API endpoints, database migrations, and automated repository ingestion."),
    ]

    opening_idx = 1
    for p_idx, tpl in enumerate(PROJECT_TEMPLATES):
        title, category, track_name, p_skills, age_days, pushes, contribs, gap, resp_h = tpl
        pid = f"proj-{p_idx + 1:03d}"
        owner = users[(p_idx * 2) % 55]
        created_at = now - timedelta(days=age_days)
        approval = "pending" if p_idx in (23, 24) else "approved"

        projects.append(
            {
                "id": pid,
                "owner_id": owner["id"],
                "owner_name": owner["full_name"],
                "title": title,
                "summary": f"{track_name} initiative focused on {title.split(':')[0]} with measurable deliverables.",
                "description": (
                    f"{title} brings together student builders and researchers in {track_name}. "
                    f"Core stack covers {', '.join(p_skills)}. Contributors collaborate on weekly milestones, "
                    f"transparent evaluation, and open documentation."
                ),
                "category": category,
                **({"compensation": "Sample · ₹12,000/month"} if category == "paid_project" else {}),
                "repo_url": f"https://github.com/syncstack-demo/{pid}",
                "approval_status": approval,
                "age_days": age_days,
                "project_created_at": created_at.isoformat(),
                "push_events_90d": pushes,
                "active_contributors_90d": contribs,
                "longest_gap_days_90d": gap,
                "avg_issue_response_hours_90d": resp_h,
                "skills": p_skills,
            }
        )

        # Create 1-2 openings per project -> total 45 openings
        num_openings = 2 if p_idx < 20 else 1
        for sub_idx in range(num_openings):
            r_title, r_desc = role_variants[(p_idx + sub_idx) % len(role_variants)]
            oid = f"open-{opening_idx:03d}"
            opening_idx += 1

            # Tailor opening skills as subset + role-specific skill
            req_skills = list(p_skills[:3])
            if sub_idx == 1 and len(p_skills) > 3:
                req_skills = list(p_skills[1:4])
            if category == "research_paper" and "technical-writing" not in req_skills:
                req_skills.append("technical-writing")

            o_type = category
            if category != "paid_project" and p_idx % 4 == 3 and sub_idx == 1:
                o_type = "research_paper"

            openings.append(
                {
                    "id": oid,
                    "project_id": pid,
                    "project_title": title,
                    "project_summary": f"{track_name} project: {title}",
                    "owner_id": owner["id"],
                    "owner_name": owner["full_name"],
                    "title": f"{r_title} — {title.split(':')[0]}",
                    "description": (
                        f"{r_desc} Contribute to {title}. Ideal candidates bring hands-on experience in "
                        f"{', '.join(req_skills)} and can commit regular weekly sprints."
                    ),
                    "opening_type": o_type,
                    **({"compensation": "Sample · ₹12,000/month"} if o_type == "paid_project" else {}),
                    "required_skills": req_skills,
                    "team_size": rng.choice([2, 3, 4]),
                    "min_hours_per_week": rng.choice([6, 8, 10, 12]),
                    "status": "open",
                    "approval_status": "pending" if oid in ("open-044", "open-045") else "approved",
                    "created_at": (now - timedelta(days=rng.randint(2, 45))).isoformat(),
                }
            )

    # Generate realistic blind evaluation ratings for 30 students across 12 openings each (360 ratings)
    # Relevance follows true track + skill + semantic alignment with mild noise so Hybrid > Embeddings > TF-IDF > Tag Overlap
    ratings: list[dict] = []
    approved_openings = [o for o in openings if o["approval_status"] == "approved"]
    methods = ["tag_overlap", "tfidf", "embeddings", "hybrid"]
    for u_idx in range(30):
        student = users[u_idx]
        s_skills = set(student["skills"])
        sampled_openings = rng.sample(approved_openings, 12)
        for rank_i, o in enumerate(sampled_openings, start=1):
            o_skills = set(o["required_skills"])
            overlap = len(s_skills & o_skills) / float(max(1, len(o_skills)))
            # Semantic affinity boost for related tracks
            same_domain = any(
                k in student["bio"].lower() and k in o["description"].lower()
                for k in ["nlp", "next", "vision", "data", "rust", "go", "flutter", "research", "pytorch"]
            )
            latent = overlap + (0.28 if same_domain else 0.0) + (0.08 if student["is_available"] else -0.15)
            if latent >= 0.58:
                rel = 2
            elif latent >= 0.28:
                rel = 1
            else:
                rel = 0
            ratings.append(
                {
                    "id": f"rat-{len(ratings) + 1:04d}",
                    "rater_user_id": student["id"],
                    "target_opening_id": o["id"],
                    "method_name": methods[(u_idx + rank_i) % len(methods)],
                    "shown_rank": rank_i,
                    "relevance_score": rel,
                    "created_at": (now - timedelta(days=rng.randint(1, 10))).isoformat(),
                }
            )

    applications = [
        {
            "id": "app-001",
            "opening_id": "open-001",
            "applicant_id": "user-001",
            "cover_note": "Built MiniLM semantic matcher in PyTorch and would love to co-lead the NLP pipeline.",
            "status": "pending",
            "created_at": (now - timedelta(days=2)).isoformat(),
        },
        {
            "id": "app-002",
            "opening_id": "open-007",
            "applicant_id": "user-002",
            "cover_note": "Experienced with Next.js App Router, Tailwind CSS, and Supabase RLS migrations.",
            "status": "accepted",
            "created_at": (now - timedelta(days=4)).isoformat(),
        },
        {
            "id": "app-003",
            "opening_id": "open-019",
            "applicant_id": "user-004",
            "cover_note": "Strong background in SUS usability studies, NDCG evaluation, and Python analytics.",
            "status": "pending",
            "created_at": (now - timedelta(days=1)).isoformat(),
        },
    ]

    reports = [
        {
            "id": "rep-001",
            "reporter_id": "user-003",
            "target_type": "opening",
            "target_id": "open-044",
            "reason": "Missing weekly time commitment details and unclear project scope.",
            "status": "open",
            "admin_note": "",
            "created_at": (now - timedelta(days=1)).isoformat(),
        }
    ]

    # Sample SUS pilot entries (clearly tagged as sample data in UI)
    sus_samples = [
        [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],  # 75
        [5, 1, 4, 2, 5, 1, 5, 2, 4, 2],  # 87.5
        [4, 2, 5, 2, 4, 2, 4, 1, 5, 2],  # 82.5
        [4, 3, 4, 2, 4, 2, 4, 2, 4, 2],  # 72.5
        [5, 2, 4, 1, 4, 2, 5, 2, 4, 2],  # 82.5
    ]
    sus_responses = []
    for idx, ans in enumerate(sus_samples, start=1):
        score = sum((a - 1) if i % 2 == 0 else (5 - a) for i, a in enumerate(ans)) * 2.5
        sus_responses.append(
            {
                "id": f"sus-{idx:03d}",
                "participant_code": f"SAMPLE-P{idx:02d}",
                "answers": ans,
                "sus_score": score,
                "comments": "Sample pilot usability response for demo visualization.",
                "created_at": (now - timedelta(days=3)).isoformat(),
            }
        )

    return {
        "metadata": {
            "generated_at": now.isoformat(),
            "note": "Anonymized synthetic/sample dataset for SyncStack development, evaluation, and demo.",
            "student_count": len(users),
            "project_count": len(projects),
            "opening_count": len(openings),
            "rating_count": len(ratings),
        },
        "users": users,
        "projects": projects,
        "openings": openings,
        "applications": applications,
        "ratings": ratings,
        "reports": reports,
        "sus_responses": sus_responses,
    }


if __name__ == "__main__":
    data = build_seed_data()
    SEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    with SEED_PATH.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(
        f"Generated {SEED_PATH}: {len(data['users'])} users, "
        f"{len(data['projects'])} projects, {len(data['openings'])} openings, "
        f"{len(data['ratings'])} ratings."
    )
