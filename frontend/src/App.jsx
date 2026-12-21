import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AcceptInvite from "./pages/AcceptInvite";
import StudentDashboard from "./pages/StudentDashboard";
import Dashboard from "./pages/Dashboard";
import ExamSession from "./pages/ExamSession";
import PostExamReview from "./pages/PostExamReview";

// 🚀 STANDALONE GATEKEEPER COMPONENT TO ROUTE DIRECT LINKS CLEANLY
function ExamLaunchGate({ currentUser }) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const targetId = urlParams.get("id") || urlParams.get("launch");

    if (!currentUser) {
      // If not logged in, forward to login page while preserving the query parameters
      navigate(`/login${location.search}`, { replace: true });
      return;
    }

    //  UPDATED: Forward all administrative staff roles dynamically to the master manager view
    if (["admin", "editor", "recruiter"].includes(currentUser.role)) {
      navigate("/dashboard", { replace: true });
      return;
    }

    if (targetId) {
      // EXPLICIT ROUTE REDIRECT: Bypass the /portal state split and head straight into the session path
      navigate(`/exam-session/${targetId}`, { replace: true });
    } else {
      navigate("/portal", { replace: true });
    }
  }, [currentUser, location.search, navigate]);

  return (
    <div style={{ minHeight: '100vh', width: '100vw', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#0284c7', fontFamily: 'sans-serif' }}>
      Synchronizing Assessment Workspace...
    </div>
  );
}

export default function App() {
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem("cbt_session_user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [selectedExam, setSelectedExam] = useState(() => {
    const savedExam = localStorage.getItem("cbt_active_exam_metadata");
    return savedExam ? JSON.parse(savedExam) : null;
  });

  const [isViewingSession, setIsViewingSession] = useState(() => {
    return localStorage.getItem("cbt_is_viewing_session") === "true";
  });

  const handleLaunchExamEnvironment = (examItem) => {
    localStorage.setItem("cbt_active_exam_metadata", JSON.stringify(examItem));
    localStorage.setItem("cbt_is_viewing_session", "true");
    setSelectedExam(examItem);
    setIsViewingSession(true);
  };

  const handleExitExamEnvironment = () => {
    localStorage.removeItem("cbt_active_exam_metadata");
    localStorage.removeItem("cbt_is_viewing_session");
    setIsViewingSession(false);
    setSelectedExam(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("cbt_session_user");
    localStorage.removeItem("cbt_active_exam_metadata");
    localStorage.removeItem("cbt_is_viewing_session");
    localStorage.clear();
    setCurrentUser(null);
    setIsViewingSession(false);
    setSelectedExam(null);
  };

  return (
    <BrowserRouter basename="/knowledgecheck">
      <div
        style={{
          minHeight: "100vh",
          backgroundColor: "#f1f5f9",
          margin: 0,
          padding: 0,
          boxSizing: "border-box",
        }}
      >
        <Routes>
          {/* UNIFIED INTERCEPT GATEWAY */}
          <Route
            path="/"
            element={
              !currentUser ? (
                <Login
                  API_BASE_URL={API_BASE_URL}
                  setCurrentUser={setCurrentUser}
                />
              ) : ["admin", "editor", "recruiter"].includes(currentUser.role) ? (
                // 🚀 UPDATED: All coordinators automatically route straight to /dashboard upon accessing root
                <Navigate to="/dashboard" replace />
              ) : (
                <Navigate to="/portal" replace />
              )
            }
          />

          <Route
            path="/login"
            element={
              !currentUser ? (
                <Login
                  API_BASE_URL={API_BASE_URL}
                  setCurrentUser={setCurrentUser}
                />
              ) : ["admin", "editor", "recruiter"].includes(currentUser.role) ? (
                // 🚀 UPDATED: Standardizes login redirect routes for staff coordinators 
                <Navigate to="/dashboard" replace />
              ) : (
                <Navigate to="/portal" replace />
              )
            }
          />

          {/* ROBUST & ISOLATED DIRECT LANDING GATEWAY */}
          <Route 
            path="/exam/launch" 
            element={
              <ExamLaunchGate currentUser={currentUser} />
            } 
          />

          {/* FIXED DIRECT ROUTE MOUNT: Guarantees direct landing to ExamSession without any dashboard state delays */}
          <Route
            path="/exam-session/:scheduleId"
            element={
              currentUser ? (
                <ExamSession
                  API_BASE_URL={API_BASE_URL}
                  examDuration={60}
                  currentUser={currentUser}
                  onExitSession={handleExitExamEnvironment}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          <Route
            path="/signup"
            element={
              !currentUser ? (
                <Register API_BASE_URL={API_BASE_URL} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          <Route
            path="/accept-invite"
            element={<AcceptInvite API_BASE_URL={API_BASE_URL} />}
          />

          <Route
            path="/dashboard"
            element={
              currentUser && ["admin", "editor", "recruiter"].includes(currentUser.role) ? (
                // 🚀 UPDATED: Explicitly open permission views for admins, editors, and recruiters
                <Dashboard
                  API_BASE_URL={API_BASE_URL}
                  currentUser={currentUser}
                  onLogout={handleLogout}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          <Route
            path="/portal"
            element={
              currentUser ? (
                isViewingSession && selectedExam ? (
                  <ExamSession
                    API_BASE_URL={API_BASE_URL}
                    scheduleId={selectedExam.schedule_id || selectedExam.id}
                    examTitle={
                      selectedExam.exam_title ||
                      selectedExam.title ||
                      "System Evaluation"
                    }
                    examDuration={
                      selectedExam.exam_duration ||
                      selectedExam.duration_minutes ||
                      60
                    }
                    currentUser={currentUser}
                    onExitSession={handleExitExamEnvironment}
                  />
                ) : (
                  <StudentDashboard
                    API_BASE_URL={API_BASE_URL}
                    currentUser={currentUser}
                    onLaunchExam={handleLaunchExamEnvironment}
                    onLogout={handleLogout}
                  />
                )
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          {/* SECURE DYNAMIC REVIEW PATHWAY */}
          <Route
            path="/review/:attemptId"
            element={
              currentUser ? (
                <PostExamReview API_BASE_URL={API_BASE_URL} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}