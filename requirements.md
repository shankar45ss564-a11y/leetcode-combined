# LeetCode Profile Combiner - Requirements & Architecture

## Original Problem Statement
Build a web app that combines statistics from two LeetCode profiles into a single dashboard. Users input URLs of two LeetCode profiles and see merged statistics with duplicates removed.

## User Choices
- Data fetching: LeetCode GraphQL API (free, reliable)
- Authentication: None (skip OAuth)
- Theme: Dark theme similar to LeetCode
- Charts: Recharts (React-friendly, matches LeetCode aesthetic)

## Architecture

### Tech Stack
- **Frontend**: React.js + TailwindCSS + Recharts + Shadcn/UI
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **API**: LeetCode GraphQL API

### Backend Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/` | GET | Health check |
| `/api/profile-data` | POST | Fetch two LeetCode profiles |
| `/api/process-stats` | POST | Merge and process stats |
| `/api/stats/{id}` | GET | Get cached stats by ID |
| `/api/recent-comparisons` | GET | Get comparison history |

### Data Flow
1. User enters two LeetCode profile URLs/usernames
2. Backend fetches profile data via LeetCode GraphQL API
3. Backend merges stats, estimates duplicates, calculates combined metrics
4. Results displayed in dashboard with charts

### Features Implemented
- [x] Profile URL input form (accepts URLs or usernames)
- [x] Combined stats display (total, easy, medium, hard)
- [x] Difficulty breakdown bar chart
- [x] Category distribution pie chart (top 10)
- [x] Submission activity area chart (last 12 months)
- [x] Contest rating history line chart
- [x] Profile comparison cards
- [x] Overlap analysis statistics
- [x] Difficulty filter dropdown
- [x] Tab-based chart navigation
- [x] Responsive dark theme design
- [x] Error handling and loading states
- [x] Toast notifications

## Next Action Items
1. Add date range filter for submission activity
2. Implement category filter functionality
3. Add export feature (PDF/PNG of dashboard)
4. Cache API responses to reduce LeetCode API calls
5. Add problem list view with search/filter
6. Implement share link functionality
