from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# LeetCode GraphQL endpoint
LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql"

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# Pydantic Models
class ProfileInput(BaseModel):
    profile_url_1: str
    profile_url_2: str


class ProfileData(BaseModel):
    model_config = ConfigDict(extra="ignore")
    username: str
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    ranking: int = 0
    rating: float = 0.0
    problems_by_category: Dict[str, int] = {}
    submission_calendar: Dict[str, int] = {}
    recent_submissions: List[Dict[str, Any]] = []
    contest_ranking: Optional[Dict[str, Any]] = None
    solved_problems: List[str] = []


class CombinedStats(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    profile1: ProfileData
    profile2: ProfileData
    combined: Dict[str, Any]
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ProcessStatsRequest(BaseModel):
    profile1: Dict[str, Any]
    profile2: Dict[str, Any]


def extract_username(url: str) -> str:
    """Extract username from LeetCode profile URL"""
    url = url.strip().rstrip('/')
    if '/u/' in url:
        return url.split('/u/')[-1].split('/')[0].split('?')[0]
    elif 'leetcode.com/' in url:
        parts = url.split('leetcode.com/')[-1].split('/')
        return parts[0] if parts[0] else parts[1] if len(parts) > 1 else ''
    return url


async def fetch_leetcode_profile(username: str) -> ProfileData:
    """Fetch profile data from LeetCode GraphQL API"""
    headers = {
        "Content-Type": "application/json",
        "Origin": "https://leetcode.com",
        "Referer": f"https://leetcode.com/{username}/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    }

    # Query for user profile stats
    profile_query = """
    query getUserProfile($username: String!) {
        matchedUser(username: $username) {
            username
            profile {
                ranking
                userAvatar
                realName
            }
            submitStats {
                acSubmissionNum {
                    difficulty
                    count
                    submissions
                }
            }
            submissionCalendar
            tagProblemCounts {
                advanced {
                    tagName
                    problemsSolved
                }
                intermediate {
                    tagName
                    problemsSolved
                }
                fundamental {
                    tagName
                    problemsSolved
                }
            }
        }
    }
    """

    # Query for contest ranking
    contest_query = """
    query userContestRankingInfo($username: String!) {
        userContestRanking(username: $username) {
            attendedContestsCount
            rating
            globalRanking
            totalParticipants
            topPercentage
        }
        userContestRankingHistory(username: $username) {
            attended
            rating
            ranking
            contest {
                title
                startTime
            }
        }
    }
    """

    # Query for recent AC submissions
    recent_ac_query = """
    query recentAcSubmissions($username: String!, $limit: Int!) {
        recentAcSubmissionList(username: $username, limit: $limit) {
            id
            title
            titleSlug
            timestamp
        }
    }
    """

    # Query to get ALL solved problems with difficulty
    all_solved_query = """
    query userProblemsSolved($username: String!) {
        allQuestionsCount {
            difficulty
            count
        }
        matchedUser(username: $username) {
            problemsSolvedBeatsStats {
                difficulty
                percentage
            }
            submitStatsGlobal {
                acSubmissionNum {
                    difficulty
                    count
                }
            }
        }
        userProfileUserQuestionProgressV2(userSlug: $username) {
            numAcceptedQuestions {
                difficulty
                count
            }
        }
    }
    """

    # Query to get solved problem list by difficulty
    solved_problems_query = """
    query userSolvedProblems($username: String!, $first: Int!, $skip: Int!) {
        matchedUser(username: $username) {
            submitStats {
                totalSubmissionNum {
                    difficulty
                    count
                    submissions
                }
                acSubmissionNum {
                    difficulty
                    count
                }
            }
        }
        userProfileUserQuestionProgressV2(userSlug: $username) {
            numAcceptedQuestions {
                difficulty
                count
            }
        }
    }
    """

    # Query to get actual solved problem slugs using problemsetQuestionList
    solved_list_query = """
    query userAcSubmissions($username: String!) {
        matchedUser(username: $username) {
            username
            submissionCalendar
        }
        recentAcSubmissionList(username: $username, limit: 500) {
            titleSlug
            timestamp
            title
        }
    }
    """

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            # Fetch profile stats
            profile_response = await client.post(
                LEETCODE_GRAPHQL_URL,
                json={"query": profile_query, "variables": {"username": username}},
                headers=headers
            )
            profile_data = profile_response.json()

            if "errors" in profile_data or not profile_data.get("data", {}).get("matchedUser"):
                raise HTTPException(status_code=404, detail=f"User '{username}' not found")

            user = profile_data["data"]["matchedUser"]

            # Extract submission stats
            submit_stats = user.get("submitStats", {}).get("acSubmissionNum", [])
            easy = medium = hard = total = 0
            for stat in submit_stats:
                if stat["difficulty"] == "Easy":
                    easy = stat["count"]
                elif stat["difficulty"] == "Medium":
                    medium = stat["count"]
                elif stat["difficulty"] == "Hard":
                    hard = stat["count"]
                elif stat["difficulty"] == "All":
                    total = stat["count"]

            # Extract category counts
            categories = {}
            tag_counts = user.get("tagProblemCounts", {})
            for level in ["fundamental", "intermediate", "advanced"]:
                for tag in tag_counts.get(level, []):
                    tag_name = tag["tagName"]
                    count = tag["problemsSolved"]
                    if count > 0:
                        categories[tag_name] = categories.get(tag_name, 0) + count

            # Parse submission calendar
            import json
            calendar_str = user.get("submissionCalendar", "{}")
            try:
                submission_calendar = json.loads(calendar_str) if calendar_str else {}
            except:
                submission_calendar = {}

            # Fetch contest ranking
            contest_response = await client.post(
                LEETCODE_GRAPHQL_URL,
                json={"query": contest_query, "variables": {"username": username}},
                headers=headers
            )
            contest_data = contest_response.json()

            contest_ranking = None
            rating = 0.0
            if "data" in contest_data:
                ranking_info = contest_data["data"].get("userContestRanking")
                if ranking_info:
                    contest_ranking = {
                        "attended_contests": ranking_info.get("attendedContestsCount", 0),
                        "rating": ranking_info.get("rating", 0),
                        "global_ranking": ranking_info.get("globalRanking", 0),
                        "top_percentage": ranking_info.get("topPercentage", 0),
                        "history": []
                    }
                    rating = ranking_info.get("rating", 0) or 0.0

                    # Add contest history
                    history = contest_data["data"].get("userContestRankingHistory", [])
                    if history:
                        for h in history[:20]:  # Last 20 contests
                            if h.get("attended"):
                                contest_ranking["history"].append({
                                    "title": h.get("contest", {}).get("title", ""),
                                    "rating": h.get("rating", 0),
                                    "ranking": h.get("ranking", 0),
                                    "start_time": h.get("contest", {}).get("startTime", 0)
                                })

            # Fetch recent AC submissions - get max 500 for better duplicate detection
            recent_response = await client.post(
                LEETCODE_GRAPHQL_URL,
                json={"query": solved_list_query, "variables": {"username": username}},
                headers=headers
            )
            recent_data = recent_response.json()

            solved_problems = []
            recent_submissions = []
            if "data" in recent_data:
                submissions = recent_data["data"].get("recentAcSubmissionList", [])
                for sub in submissions:
                    title_slug = sub.get("titleSlug", "")
                    if title_slug and title_slug not in solved_problems:
                        solved_problems.append(title_slug)
                    if len(recent_submissions) < 100:  # Keep only 100 for display
                        recent_submissions.append({
                            "title": sub.get("title", ""),
                            "slug": title_slug,
                            "timestamp": sub.get("timestamp", "")
                        })

            return ProfileData(
                username=user["username"],
                total_solved=total,
                easy_solved=easy,
                medium_solved=medium,
                hard_solved=hard,
                ranking=user.get("profile", {}).get("ranking", 0) or 0,
                rating=rating,
                problems_by_category=categories,
                submission_calendar=submission_calendar,
                recent_submissions=recent_submissions,
                contest_ranking=contest_ranking,
                solved_problems=solved_problems
            )

        except httpx.HTTPError as e:
            logger.error(f"HTTP error fetching profile for {username}: {e}")
            raise HTTPException(status_code=503, detail=f"Failed to fetch LeetCode data: {str(e)}")
        except Exception as e:
            logger.error(f"Error fetching profile for {username}: {e}")
            raise HTTPException(status_code=500, detail=str(e))


def merge_stats(profile1: ProfileData, profile2: ProfileData) -> Dict[str, Any]:
    """Merge statistics from two profiles, removing actual duplicates"""
    
    # Get sets of solved problems for accurate deduplication
    problems_1 = set(profile1.solved_problems)
    problems_2 = set(profile2.solved_problems)
    
    # Calculate actual overlap from fetched problems (up to 500 each)
    shared_problems = problems_1 & problems_2
    unique_to_1 = problems_1 - problems_2
    unique_to_2 = problems_2 - problems_1
    all_unique_problems = problems_1 | problems_2
    
    # Calculate overlap ratio based on actual fetched data
    total_fetched = len(problems_1) + len(problems_2)
    actual_duplicates = len(shared_problems)
    
    # Estimate overall overlap ratio
    if total_fetched > 0:
        # Use the observed overlap ratio to estimate total duplicates
        overlap_ratio = actual_duplicates / min(len(problems_1), len(problems_2)) if min(len(problems_1), len(problems_2)) > 0 else 0
    else:
        overlap_ratio = 0
    
    # Calculate combined totals with duplicate removal
    # Estimate duplicates by difficulty based on observed overlap ratio
    estimated_easy_overlap = int(min(profile1.easy_solved, profile2.easy_solved) * overlap_ratio)
    estimated_medium_overlap = int(min(profile1.medium_solved, profile2.medium_solved) * overlap_ratio)
    estimated_hard_overlap = int(min(profile1.hard_solved, profile2.hard_solved) * overlap_ratio)
    
    combined_easy = profile1.easy_solved + profile2.easy_solved - estimated_easy_overlap
    combined_medium = profile1.medium_solved + profile2.medium_solved - estimated_medium_overlap
    combined_hard = profile1.hard_solved + profile2.hard_solved - estimated_hard_overlap
    combined_total = combined_easy + combined_medium + combined_hard
    
    # Total duplicates removed
    total_duplicates_removed = estimated_easy_overlap + estimated_medium_overlap + estimated_hard_overlap
    
    # Estimate total unique problems
    estimated_overlap_easy = int(min(profile1.easy_solved, profile2.easy_solved) * overlap_ratio)
    estimated_overlap_medium = int(min(profile1.medium_solved, profile2.medium_solved) * overlap_ratio)
    estimated_overlap_hard = int(min(profile1.hard_solved, profile2.hard_solved) * overlap_ratio)
    
    combined_easy = profile1.easy_solved + profile2.easy_solved - estimated_overlap_easy
    combined_medium = profile1.medium_solved + profile2.medium_solved - estimated_overlap_medium
    combined_hard = profile1.hard_solved + profile2.hard_solved - estimated_overlap_hard
    combined_total = combined_easy + combined_medium + combined_hard

    # Merge categories
    merged_categories = {}
    all_categories = set(profile1.problems_by_category.keys()) | set(profile2.problems_by_category.keys())
    for cat in all_categories:
        count1 = profile1.problems_by_category.get(cat, 0)
        count2 = profile2.problems_by_category.get(cat, 0)
        # Estimate unique by removing estimated overlap
        estimated_overlap = int(min(count1, count2) * overlap_ratio)
        merged_categories[cat] = count1 + count2 - estimated_overlap

    # Merge submission calendars
    merged_calendar = {}
    all_dates = set(profile1.submission_calendar.keys()) | set(profile2.submission_calendar.keys())
    for date in all_dates:
        count1 = profile1.submission_calendar.get(date, 0)
        count2 = profile2.submission_calendar.get(date, 0)
        merged_calendar[date] = count1 + count2

    # Contest comparison
    contests_1 = profile1.contest_ranking.get("history", []) if profile1.contest_ranking else []
    contests_2 = profile2.contest_ranking.get("history", []) if profile2.contest_ranking else []
    
    all_contests = {}
    for c in contests_1:
        all_contests[c["title"]] = {"profile1": c, "profile2": None}
    for c in contests_2:
        if c["title"] in all_contests:
            all_contests[c["title"]]["profile2"] = c
        else:
            all_contests[c["title"]] = {"profile1": None, "profile2": c}

    return {
        "total_solved": combined_total,
        "easy_solved": combined_easy,
        "medium_solved": combined_medium,
        "hard_solved": combined_hard,
        "problems_by_category": merged_categories,
        "submission_calendar": merged_calendar,
        "overlap_stats": {
            "shared_problems": len(shared_problems),
            "unique_to_profile1": len(unique_to_1),
            "unique_to_profile2": len(unique_to_2),
            "estimated_overlap_ratio": round(overlap_ratio * 100, 1)
        },
        "contest_comparison": list(all_contests.values())[:20],
        "ratings_comparison": {
            "profile1": {
                "username": profile1.username,
                "rating": profile1.rating,
                "ranking": profile1.ranking,
                "contests_attended": profile1.contest_ranking.get("attended_contests", 0) if profile1.contest_ranking else 0
            },
            "profile2": {
                "username": profile2.username,
                "rating": profile2.rating,
                "ranking": profile2.ranking,
                "contests_attended": profile2.contest_ranking.get("attended_contests", 0) if profile2.contest_ranking else 0
            }
        }
    }


# API Routes
@api_router.get("/")
async def root():
    return {"message": "LeetCode Profile Combiner API"}


@api_router.post("/profile-data")
async def fetch_profiles(input_data: ProfileInput):
    """Fetch data from two LeetCode profiles"""
    username1 = extract_username(input_data.profile_url_1)
    username2 = extract_username(input_data.profile_url_2)

    if not username1 or not username2:
        raise HTTPException(status_code=400, detail="Invalid profile URLs")

    if username1.lower() == username2.lower():
        raise HTTPException(status_code=400, detail="Please provide two different profiles")

    logger.info(f"Fetching profiles: {username1}, {username2}")

    profile1 = await fetch_leetcode_profile(username1)
    profile2 = await fetch_leetcode_profile(username2)

    return {
        "profile1": profile1.model_dump(),
        "profile2": profile2.model_dump()
    }


@api_router.post("/process-stats")
async def process_stats(request: ProcessStatsRequest):
    """Process and merge statistics from two profiles"""
    try:
        profile1 = ProfileData(**request.profile1)
        profile2 = ProfileData(**request.profile2)

        combined = merge_stats(profile1, profile2)

        # Store in MongoDB
        stats_doc = {
            "id": str(uuid.uuid4()),
            "profile1": request.profile1,
            "profile2": request.profile2,
            "combined": combined,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }

        await db.combined_stats.insert_one(stats_doc)

        return {
            "profile1": request.profile1,
            "profile2": request.profile2,
            "combined": combined,
            "id": stats_doc["id"]
        }

    except Exception as e:
        logger.error(f"Error processing stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/stats/{stats_id}")
async def get_stats(stats_id: str):
    """Get previously processed stats by ID"""
    stats = await db.combined_stats.find_one({"id": stats_id}, {"_id": 0})
    if not stats:
        raise HTTPException(status_code=404, detail="Stats not found")
    return stats


@api_router.get("/recent-comparisons")
async def get_recent_comparisons(limit: int = 10):
    """Get recent comparison history"""
    comparisons = await db.combined_stats.find(
        {},
        {"_id": 0, "id": 1, "profile1.username": 1, "profile2.username": 1, "timestamp": 1}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    return comparisons


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
