import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import { Code2, GitMerge, TrendingUp, Users, Loader2 } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const LandingPage = ({ setProfileData, setCombinedStats }) => {
  const navigate = useNavigate();
  const [profileUrl1, setProfileUrl1] = useState("");
  const [profileUrl2, setProfileUrl2] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!profileUrl1.trim() || !profileUrl2.trim()) {
      toast.error("Please enter both LeetCode profile URLs");
      return;
    }

    setIsLoading(true);

    try {
      // Fetch profile data
      const profileResponse = await axios.post(`${API}/profile-data`, {
        profile_url_1: profileUrl1,
        profile_url_2: profileUrl2,
      });

      const profiles = profileResponse.data;
      setProfileData(profiles);

      // Process and merge stats
      const statsResponse = await axios.post(`${API}/process-stats`, {
        profile1: profiles.profile1,
        profile2: profiles.profile2,
      });

      setCombinedStats(statsResponse.data);
      toast.success("Profiles loaded successfully!");
      navigate("/dashboard");
    } catch (error) {
      console.error("Error:", error);
      const message =
        error.response?.data?.detail || "Failed to fetch profiles. Please check the URLs.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    {
      icon: <GitMerge className="w-6 h-6" />,
      title: "Merge Stats",
      description: "Combine problems from multiple accounts with duplicate removal",
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      title: "Track Progress",
      description: "Visualize combined progress with interactive charts",
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Compare Profiles",
      description: "Side-by-side comparison of ratings and contest history",
    },
    {
      icon: <Code2 className="w-6 h-6" />,
      title: "Category Analysis",
      description: "See combined problem counts by topic and difficulty",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12 hero-gradient">
        <div className="max-w-4xl w-full mx-auto text-center space-y-8">
          {/* Logo */}
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-3">
              <Code2 className="w-10 h-10 md:w-12 md:h-12 text-primary" />
              <h1
                className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tighter font-mono uppercase logo-gradient"
                data-testid="app-title"
              >
                LC MERGE
              </h1>
            </div>
            <p className="text-base md:text-lg text-muted-foreground max-w-xl mx-auto">
              Combine your LeetCode profiles into one unified dashboard. Track
              progress, compare stats, and see your true competitive programming
              journey.
            </p>
          </div>

          {/* Input Form */}
          <Card className="p-6 md:p-8 bg-card/50 backdrop-blur-sm border-border">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                    Profile 1
                  </label>
                  <div className="input-wrapper rounded-none">
                    <Input
                      type="text"
                      placeholder="leetcode.com/u/username1"
                      value={profileUrl1}
                      onChange={(e) => setProfileUrl1(e.target.value)}
                      className="bg-transparent border-0 font-mono h-12 rounded-none placeholder:text-muted-foreground/50"
                      data-testid="profile-url-1-input"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                    Profile 2
                  </label>
                  <div className="input-wrapper rounded-none">
                    <Input
                      type="text"
                      placeholder="leetcode.com/u/username2"
                      value={profileUrl2}
                      onChange={(e) => setProfileUrl2(e.target.value)}
                      className="bg-transparent border-0 font-mono h-12 rounded-none placeholder:text-muted-foreground/50"
                      data-testid="profile-url-2-input"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full md:w-auto px-12 bg-primary text-primary-foreground hover:bg-primary/90 h-12 rounded-none font-mono uppercase tracking-wider text-sm border-b-2 border-primary-foreground/20"
                data-testid="merge-profiles-btn"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Fetching Profiles...
                  </>
                ) : (
                  <>
                    <GitMerge className="mr-2 h-4 w-4" />
                    Merge Profiles
                  </>
                )}
              </Button>
            </form>

            <p className="text-xs text-muted-foreground mt-4 font-mono">
              Enter LeetCode profile URLs or just usernames (e.g., "neal_wu" or
              "leetcode.com/u/neal_wu")
            </p>
          </Card>

          {/* Features Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-8">
            {features.map((feature, index) => (
              <Card
                key={index}
                className="stat-card p-5 bg-card/40 border-border text-left"
                data-testid={`feature-card-${index}`}
              >
                <div className="text-primary mb-3">{feature.icon}</div>
                <h3 className="font-mono font-semibold text-sm mb-1">
                  {feature.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {feature.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-4 px-4 border-t border-border">
        <p className="text-center text-xs text-muted-foreground font-mono">
          Built with the LeetCode GraphQL API
        </p>
      </footer>
    </div>
  );
};

export default LandingPage;
