import { useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import Dashboard from "./pages/Dashboard";
import { Toaster } from "./components/ui/sonner";

function App() {
  const [profileData, setProfileData] = useState(null);
  const [combinedStats, setCombinedStats] = useState(null);

  return (
    <div className="app-container">
      <div className="scanline-overlay" />
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <LandingPage
                setProfileData={setProfileData}
                setCombinedStats={setCombinedStats}
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              <Dashboard
                profileData={profileData}
                combinedStats={combinedStats}
              />
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" theme="dark" />
    </div>
  );
}

export default App;
