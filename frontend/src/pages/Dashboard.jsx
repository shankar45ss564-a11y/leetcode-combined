import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Progress } from "../components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import {
  ArrowLeft,
  Trophy,
  Target,
  TrendingUp,
  Users,
  Calendar,
  Filter,
  Code2,
} from "lucide-react";

const COLORS = {
  easy: "#22c55e",
  medium: "#eab308",
  hard: "#ef4444",
  primary: "#22c55e",
  secondary: "#0ea5e9",
  accent: "#a855f7",
};

const Dashboard = ({ profileData, combinedStats }) => {
  const navigate = useNavigate();
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [timeRange, setTimeRange] = useState("all");

  // Move all data processing to avoid conditional hook calls
  const profile1 = profileData?.profile1;
  const profile2 = profileData?.profile2;
  const combined = combinedStats?.combined;

  // Category data for pie chart
  const categoryData = useMemo(() => {
    if (!combined?.problems_by_category) return [];
    const categories = combined.problems_by_category || {};
    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [combined?.problems_by_category]);

  const pieColors = [
    "#22c55e",
    "#0ea5e9",
    "#eab308",
    "#ef4444",
    "#a855f7",
    "#f97316",
    "#06b6d4",
    "#ec4899",
    "#14b8a6",
    "#8b5cf6",
  ];

  // Submission calendar to monthly data
  const progressData = useMemo(() => {
    if (!combined?.submission_calendar) return [];
    const calendar = combined.submission_calendar || {};
    const monthlyData = {};

    Object.entries(calendar).forEach(([timestamp, count]) => {
      const date = new Date(parseInt(timestamp) * 1000);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyData[monthKey] = (monthlyData[monthKey] || 0) + count;
    });

    return Object.entries(monthlyData)
      .map(([month, submissions]) => ({
        month: new Date(month + "-01").toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
        }),
        submissions,
      }))
      .sort((a, b) => new Date(a.month) - new Date(b.month))
      .slice(-12);
  }, [combined?.submission_calendar]);

  // Rating comparison data
  const ratingComparison = combined?.ratings_comparison || {};

  // Contest history data
  const contestHistory = useMemo(() => {
    if (!profile1 || !profile2) return [];
    const history1 = profile1.contest_ranking?.history || [];
    const history2 = profile2.contest_ranking?.history || [];

    const allContests = [...history1, ...history2]
      .sort((a, b) => a.start_time - b.start_time)
      .slice(-15);

    return allContests.map((contest) => {
      const c1 = history1.find((h) => h.title === contest.title);
      const c2 = history2.find((h) => h.title === contest.title);
      return {
        name: contest.title.replace("Weekly Contest ", "WC").replace("Biweekly Contest ", "BWC"),
        [profile1.username]: c1?.rating || null,
        [profile2.username]: c2?.rating || null,
      };
    });
  }, [profile1, profile2]);

  // Filter categories based on filter
  const filteredCategories = useMemo(() => {
    if (categoryFilter === "all") return categoryData;
    return categoryData.filter((cat) =>
      cat.name.toLowerCase().includes(categoryFilter.toLowerCase())
    );
  }, [categoryData, categoryFilter]);

  // Difficulty chart data
  const difficultyData = useMemo(() => {
    if (!profile1 || !profile2 || !combined) return [];
    return [
      {
        name: "Easy",
        profile1: profile1.easy_solved,
        profile2: profile2.easy_solved,
        combined: combined.easy_solved,
        fill: COLORS.easy,
      },
      {
        name: "Medium",
        profile1: profile1.medium_solved,
        profile2: profile2.medium_solved,
        combined: combined.medium_solved,
        fill: COLORS.medium,
      },
      {
        name: "Hard",
        profile1: profile1.hard_solved,
        profile2: profile2.hard_solved,
        combined: combined.hard_solved,
        fill: COLORS.hard,
      },
    ];
  }, [profile1, profile2, combined]);

  useEffect(() => {
    if (!profileData || !combinedStats) {
      navigate("/");
    }
  }, [profileData, combinedStats, navigate]);

  if (!profileData || !combinedStats) {
    return null;
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="custom-tooltip">
          <p className="font-mono text-sm font-semibold mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {entry.value}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
              className="rounded-none"
              data-testid="back-btn"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold font-mono tracking-tight">
                Combined Dashboard
              </h1>
              <p className="text-sm text-muted-foreground font-mono">
                {profile1.username} + {profile2.username}
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
              <SelectTrigger
                className="w-[130px] rounded-none font-mono text-xs"
                data-testid="difficulty-filter"
              >
                <SelectValue placeholder="Difficulty" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Difficulties</SelectItem>
                <SelectItem value="easy">Easy</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card
            className="stat-card p-5 bg-card/40 border-border"
            data-testid="total-solved-card"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-primary/10 rounded">
                <Target className="h-5 w-5 text-primary" />
              </div>
              <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                Total Solved
              </span>
            </div>
            <p className="text-3xl md:text-4xl font-bold font-mono text-primary">
              {combined.total_solved}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              ~{combined.overlap_stats?.estimated_overlap_ratio}% overlap
            </p>
          </Card>

          <Card
            className="stat-card p-5 bg-card/40 border-border"
            data-testid="easy-solved-card"
          >
            <div className="flex items-center gap-3 mb-3">
              <Badge className="badge-easy text-xs font-mono">EASY</Badge>
            </div>
            <p className="text-3xl md:text-4xl font-bold font-mono" style={{ color: COLORS.easy }}>
              {combined.easy_solved}
            </p>
            <Progress
              value={(combined.easy_solved / combined.total_solved) * 100}
              className="h-1 mt-2"
            />
          </Card>

          <Card
            className="stat-card p-5 bg-card/40 border-border"
            data-testid="medium-solved-card"
          >
            <div className="flex items-center gap-3 mb-3">
              <Badge className="badge-medium text-xs font-mono">MEDIUM</Badge>
            </div>
            <p
              className="text-3xl md:text-4xl font-bold font-mono"
              style={{ color: COLORS.medium }}
            >
              {combined.medium_solved}
            </p>
            <Progress
              value={(combined.medium_solved / combined.total_solved) * 100}
              className="h-1 mt-2"
            />
          </Card>

          <Card
            className="stat-card p-5 bg-card/40 border-border"
            data-testid="hard-solved-card"
          >
            <div className="flex items-center gap-3 mb-3">
              <Badge className="badge-hard text-xs font-mono">HARD</Badge>
            </div>
            <p className="text-3xl md:text-4xl font-bold font-mono" style={{ color: COLORS.hard }}>
              {combined.hard_solved}
            </p>
            <Progress
              value={(combined.hard_solved / combined.total_solved) * 100}
              className="h-1 mt-2"
            />
          </Card>
        </div>

        {/* Profile Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="comparison-card p-5" data-testid="profile1-comparison">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-mono font-semibold">{profile1.username}</h3>
                <p className="text-xs text-muted-foreground">Profile 1</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold font-mono">{profile1.total_solved}</p>
                <p className="text-xs text-muted-foreground">Solved</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-secondary">
                  {Math.round(profile1.rating || 0)}
                </p>
                <p className="text-xs text-muted-foreground">Rating</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono">
                  {profile1.contest_ranking?.attended_contests || 0}
                </p>
                <p className="text-xs text-muted-foreground">Contests</p>
              </div>
            </div>
          </Card>

          <Card className="comparison-card p-5" data-testid="profile2-comparison">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <Users className="h-5 w-5 text-accent" />
              </div>
              <div>
                <h3 className="font-mono font-semibold">{profile2.username}</h3>
                <p className="text-xs text-muted-foreground">Profile 2</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold font-mono">{profile2.total_solved}</p>
                <p className="text-xs text-muted-foreground">Solved</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-secondary">
                  {Math.round(profile2.rating || 0)}
                </p>
                <p className="text-xs text-muted-foreground">Rating</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono">
                  {profile2.contest_ranking?.attended_contests || 0}
                </p>
                <p className="text-xs text-muted-foreground">Contests</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Charts Section */}
        <Tabs defaultValue="difficulty" className="space-y-4">
          <TabsList className="bg-card/50 rounded-none border border-border">
            <TabsTrigger
              value="difficulty"
              className="font-mono text-xs rounded-none data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              data-testid="difficulty-tab"
            >
              Difficulty
            </TabsTrigger>
            <TabsTrigger
              value="categories"
              className="font-mono text-xs rounded-none data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              data-testid="categories-tab"
            >
              Categories
            </TabsTrigger>
            <TabsTrigger
              value="progress"
              className="font-mono text-xs rounded-none data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              data-testid="progress-tab"
            >
              Progress
            </TabsTrigger>
            <TabsTrigger
              value="contests"
              className="font-mono text-xs rounded-none data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              data-testid="contests-tab"
            >
              Contests
            </TabsTrigger>
          </TabsList>

          {/* Difficulty Breakdown */}
          <TabsContent value="difficulty">
            <Card className="chart-container" data-testid="difficulty-chart">
              <h3 className="font-mono font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Difficulty Breakdown
              </h3>
              <div className="h-[300px] md:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={difficultyData} barGap={8}>
                    <XAxis
                      dataKey="name"
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Bar
                      dataKey="profile1"
                      name={profile1.username}
                      fill={COLORS.primary}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="profile2"
                      name={profile2.username}
                      fill={COLORS.secondary}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="combined"
                      name="Combined"
                      fill={COLORS.accent}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </TabsContent>

          {/* Category Distribution */}
          <TabsContent value="categories">
            <Card className="chart-container" data-testid="categories-chart">
              <h3 className="font-mono font-semibold mb-4 flex items-center gap-2">
                <Code2 className="h-4 w-4 text-primary" />
                Category Distribution (Top 10)
              </h3>
              <div className="h-[300px] md:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={filteredCategories}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={120}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                      labelLine={{ stroke: "#64748b" }}
                    >
                      {filteredCategories.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={pieColors[index % pieColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </TabsContent>

          {/* Progress Over Time */}
          <TabsContent value="progress">
            <Card className="chart-container" data-testid="progress-chart">
              <h3 className="font-mono font-semibold mb-4 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Submission Activity (Last 12 Months)
              </h3>
              <div className="h-[300px] md:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={progressData}>
                    <defs>
                      <linearGradient id="colorSubmissions" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="month"
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="submissions"
                      name="Submissions"
                      stroke={COLORS.primary}
                      strokeWidth={2}
                      fill="url(#colorSubmissions)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </TabsContent>

          {/* Contest Rating History */}
          <TabsContent value="contests">
            <Card className="chart-container" data-testid="contests-chart">
              <h3 className="font-mono font-semibold mb-4 flex items-center gap-2">
                <Trophy className="h-4 w-4 text-secondary" />
                Contest Rating History
              </h3>
              {contestHistory.length > 0 ? (
                <div className="h-[300px] md:h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={contestHistory}>
                      <XAxis
                        dataKey="name"
                        stroke="#64748b"
                        tick={{ fill: "#64748b", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fill: "#64748b", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey={profile1.username}
                        stroke={COLORS.primary}
                        strokeWidth={2}
                        dot={{ fill: COLORS.primary, strokeWidth: 0, r: 4 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey={profile2.username}
                        stroke={COLORS.secondary}
                        strokeWidth={2}
                        dot={{ fill: COLORS.secondary, strokeWidth: 0, r: 4 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  No contest history available
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>

        {/* Overlap Statistics */}
        <Card className="p-5 bg-card/40 border-border" data-testid="overlap-stats">
          <h3 className="font-mono font-semibold mb-4">Overlap Analysis</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-background/50 rounded">
              <p className="text-2xl font-bold font-mono text-primary">
                {combined.overlap_stats?.shared_problems || 0}
              </p>
              <p className="text-xs text-muted-foreground">Shared Problems</p>
            </div>
            <div className="text-center p-4 bg-background/50 rounded">
              <p className="text-2xl font-bold font-mono">
                {combined.overlap_stats?.unique_to_profile1 || 0}
              </p>
              <p className="text-xs text-muted-foreground">Unique to {profile1.username}</p>
            </div>
            <div className="text-center p-4 bg-background/50 rounded">
              <p className="text-2xl font-bold font-mono">
                {combined.overlap_stats?.unique_to_profile2 || 0}
              </p>
              <p className="text-xs text-muted-foreground">Unique to {profile2.username}</p>
            </div>
            <div className="text-center p-4 bg-background/50 rounded">
              <p className="text-2xl font-bold font-mono text-secondary">
                {combined.overlap_stats?.estimated_overlap_ratio || 0}%
              </p>
              <p className="text-xs text-muted-foreground">Estimated Overlap</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
