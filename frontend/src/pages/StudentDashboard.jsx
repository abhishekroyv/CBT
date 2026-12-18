import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';

export default function StudentDashboard({ API_BASE_URL, currentUser, onLaunchExam, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [exams, setExExams] = useState([]);
  
  // --- STATE LAYER FOR TOP-CENTER NOTIFICATIONS & OVERLAYS ---
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [launchModalContext, setLaunchModalContext] = useState({ show: false, examItem: null });

  const showNotification = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  // Read intended navigation tab state to perfectly satisfy auto-opening the completed tab post-submit
  const [activeTab, setActiveTab] = useState(location.state?.targetTab || 'Active'); 
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const fetchSchedulesList = async () => {
      try {
        setErrorMessage('');
        
        // API CONTRACT REALIGNMENT: Target the optimized backend exams/schedules router block cleanly
        const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
        const targetUrl = `${baseRoot}/api/exams/schedules`;
        
        const res = await axios.get(targetUrl, {
          params: { candidate_id: currentUser?.id }
        });
        
        // PAYLOAD ENVELOOP UNPACKING: Safely extract data arrays matching both pagination envelopes and flat fallback structures
        let parsedSchedulesArray = [];
        if (res.data && res.data.success && res.data.data) {
          parsedSchedulesArray = res.data.data.schedules || res.data.data || [];
        } else if (Array.isArray(res.data)) {
          parsedSchedulesArray = res.data;
        }

        setExExams(parsedSchedulesArray);

        const urlParams = new URLSearchParams(window.location.search);
        const targetLaunchId = urlParams.get('launch');
        if (targetLaunchId && parsedSchedulesArray.length > 0) {
          const matchedExam = parsedSchedulesArray.find(e => String(e.schedule_id) === String(targetLaunchId));
          if (matchedExam) {
            window.history.replaceState({}, document.title, window.location.pathname);
            
            const isExamCompleted = matchedExam.status === 'Completed' || 
                                    matchedExam.is_completed === true || 
                                    matchedExam.is_completed === 'true' ||
                                    matchedExam.status === 'Submitted' || 
                                    matchedExam.status === 'Timeout';

            if (isExamCompleted) {
              setActiveTab('Completed');
              showNotification("You have already submitted this exam", "error");
            } else if (matchedExam.status === 'Active' || matchedExam.status === 'Scheduled' || matchedExam.status === 'Upcoming') {
              // Standardize 'Upcoming' status checking mapping flags to seamlessly match backend names
              handleAttemptLaunchGate(matchedExam);
            } else {
              setErrorMessage(`This assessment is currently unavailable (Status: ${matchedExam.status}).`);
            }
          }
        }
      } catch (err) {
        console.error("[-] Student Dashboard fetch layout error:", err);
        setErrorMessage("Failed to pull active assessment parameter rows from server arrays.");
      } finally {
        setLoading(false);
      }
    };
    if (currentUser?.id) {
      fetchSchedulesList();
    }
  }, [API_BASE_URL, currentUser, navigate]);

  const handleAttemptLaunchGate = (examItem) => {
    const isCompleted = examItem.status === 'Completed' || 
                        examItem.is_completed === true || 
                        examItem.is_completed === 'true' ||
                        examItem.status === 'Submitted' || 
                        examItem.status === 'Timeout';

    if (isCompleted) {
      showNotification("You have already submitted this exam", "error");
      return;
    }

    if (examItem.status === 'Scheduled' || examItem.status === 'Upcoming') {
      showNotification("The exam has not started yet", "error");
      return;
    }

    setLaunchModalContext({ show: true, examItem });
  };

  const executeConfirmedLaunch = async () => {
    const examItem = launchModalContext.examItem;
    setLaunchModalContext({ show: false, examItem: null });
    
    try {
      setErrorMessage('');
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      
      // Pre-flight authorization validation against the core gateway endpoint
      await axios.post(`${baseRoot}/api/exams/${examItem.schedule_id}/start`, {
        candidate_id: currentUser?.id
      });

      localStorage.removeItem(`exam_attempt_id_${examItem.schedule_id}_${currentUser?.id}`);
      localStorage.removeItem(`exam_seconds_left_${examItem.schedule_id}_${currentUser?.id}`);
      onLaunchExam(examItem);
    } catch (err) {
      if (err.response && err.response.status === 403) {
        setErrorMessage("You are not allowed to attempt this exam.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        console.error("[-] Launch validation bypass fallback triggered:", err);
        localStorage.removeItem(`exam_attempt_id_${examItem.schedule_id}_${currentUser?.id}`);
        localStorage.removeItem(`exam_seconds_left_${examItem.schedule_id}_${currentUser?.id}`);
        onLaunchExam(examItem);
      }
    }
  };

  const executeConfirmLogout = () => {
    setShowLogoutModal(false);
    const savedEntries = { ...localStorage };
    localStorage.clear();
    Object.keys(savedEntries).forEach(key => {
      if (key.includes('_submitted')) {
        localStorage.setItem(key, savedEntries[key]);
      }
    });
    if (onLogout) onLogout();
    navigate('/'); 
  };

  const filteredExams = exams.filter(exam => {
    const showAsCompleted = exam.status === 'Completed' || 
                            exam.is_completed === true || 
                            exam.is_completed === 'true' ||
                            exam.status === 'Submitted' || 
                            exam.status === 'Timeout';
                            
    if (activeTab === 'Active') {
      return exam.status === 'Active' && !showAsCompleted;
    } else if (activeTab === 'Scheduled') {
      return (exam.status === 'Scheduled' || exam.status === 'Upcoming') && !showAsCompleted;
    } else if (activeTab === 'Completed') {
      return showAsCompleted;
    } else {
      return exam.status === activeTab;
    }
  });

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc', color: '#0284c7', fontFamily: 'sans-serif', fontSize: '16px' }}>
        Loading exam schedules...
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', color: '#1e293b', fontFamily: 'sans-serif', padding: '40px 24px', boxSizing: 'border-box' }}>
      
      {/* 🚀 FIXED TOAST LAYOUT CONFIGURED IN TOP-CENTER ALIGNMENT SPACES WITH CUSTOM TEXT */}
      {toast.show && (
        <div style={{ position: 'fixed', top: '24px', left: '50%', transform: 'translateX(-50%)', backgroundColor: toast.type === 'success' ? '#10b981' : '#ef4444', color: '#ffffff', padding: '12px 24px', borderRadius: '8px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', zIndex: 100000, fontWeight: '700', fontSize: '14px', transition: 'all 0.3s ease-in-out', textAlign: 'center' }}>
          <span>{toast.message}</span>
        </div>
      )}

      {/* 🚀 MODAL OVERLAY INLINE CONFIRM MATRIX */}
      {showLogoutModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100001 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', width: '380px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '16px', color: '#0f172a', fontWeight: '800' }}>Confirm Logout</h4>
            <p style={{ margin: '0 0 20px 0', color: '#475569', fontSize: '14px' }}>Are you sure you want to exit?</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={() => setShowLogoutModal(false)} style={{ padding: '8px 16px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>Cancel</button>
              <button onClick={executeConfirmLogout} style={{ padding: '8px 16px', border: 'none', backgroundColor: '#ef4444', color: '#ffffff', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>Logout</button>
            </div>
          </div>
        </div>
      )}

      {/* 🚀 LAUNCH ASSESSMENT INLINE MODAL WITH CLEAN TEXT MATCHES */}
      {launchModalContext.show && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100001 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', width: '380px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '16px', color: '#0f172a', fontWeight: '800' }}>Start exam?</h4>
            <p style={{ margin: '0 0 20px 0', color: '#475569', fontSize: '14px' }}>Would you like to initiate your session instance for "{launchModalContext.examItem?.exam_title}"?</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={() => setLaunchModalContext({ show: false, examItem: null })} style={{ padding: '8px 16px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>Cancel</button>
              <button onClick={executeConfirmedLaunch} style={{ padding: '8px 16px', border: 'none', backgroundColor: '#0284c7', color: '#ffffff', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>Start</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', borderBottom: '1px solid #cbd5e1', paddingBottom: '24px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '28px', fontWeight: '700', color: '#0f172a' }}>Evaluation Portal</h1>
            <p style={{ margin: '6px 0 0 0', color: '#475569', fontSize: '15px' }}>
              Welcome back, <strong style={{ color: '#0284c7' }}>{currentUser?.fullName || 'Candidate'}</strong>
            </p>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', padding: '10px 20px', borderRadius: '10px', fontSize: '13px', color: '#475569' }}>
              Candidate ID: <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>{currentUser?.id || 'N/A'}</strong>
            </div>
            
            <button 
              onClick={() => setShowLogoutModal(true)}
              style={{ backgroundColor: '#ef4444', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', boxShadow: '0 2px 4px rgba(239, 68, 68, 0.2)' }}
            >
              Logout ✕
            </button>
          </div>
        </header>

        {errorMessage && (
          <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.05)', border: '1px solid #ef4444', padding: '16px', borderRadius: '8px', color: '#dc2626', marginBottom: '24px', fontSize: '14px' }}>
            ⚠ {errorMessage}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', borderBottom: '2px solid #cbd5e1', paddingBottom: '1px', marginBottom: '32px' }}>
          {['Active', 'Scheduled', 'Completed'].map((tabName) => {
            const isSelected = activeTab === tabName;
            
            const tabCount = exams.filter(exam => {
              const showAsCompleted = exam.status === 'Completed' || exam.is_completed === true || exam.is_completed === 'true' || exam.status === 'Submitted' || exam.status === 'Timeout';
              if (tabName === 'Active') return exam.status === 'Active' && !showAsCompleted;
              if (tabName === 'Scheduled') return (exam.status === 'Scheduled' || exam.status === 'Upcoming') && !showAsCompleted;
              if (tabName === 'Completed') return showAsCompleted;
              return exam.status === tabName;
            }).length;

            return (
              <button key={tabName} onClick={() => setActiveTab(tabName)} style={{ background: isSelected ? '#0284c7' : 'transparent', color: isSelected ? '#fff' : '#475569', border: 'none', padding: '12px 28px', borderRadius: '6px 6px 0 0', fontSize: '15px', fontWeight: '700', cursor: 'pointer' }}>
                {tabName} Tests ({tabCount})
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filteredExams.length === 0 ? (
            <div style={{ textTransform: 'none', textAlign: 'center', color: '#64748b', padding: '48px 24px', border: '2px dashed #cbd5e1', borderRadius: '12px', background: '#f8fafc' }}>
              No examination profiles match this listing filter category right now.
            </div>
          ) : (
            filteredExams.map((exam) => {
              const displayDuration = exam.duration_minutes || exam.exam_duration || 60;

              const startDate = new Date(exam.start_window);
              const formattedTime = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
              const formattedDate = startDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

              const showAsCompleted = exam.status === 'Completed' || exam.is_completed === true || exam.is_completed === 'true' || exam.status === 'Submitted' || exam.status === 'Timeout';
              const isScheduledOrUpcoming = exam.status === 'Scheduled' || exam.status === 'Upcoming';

              return (
                <div key={exam.schedule_id} style={{ background: '#ffffff', border: '1px solid #cbd5e1', padding: '24px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxSizing: 'border-box', width: '100%', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                  <div style={{ flex: 1, paddingRight: '24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '600', color: '#0f172a' }}>{exam.exam_title}</h3>
                      {!showAsCompleted && exam.status === 'Active' && <span style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#27ae60', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', fontWeight: '700' }}>Live Now</span>}
                      {showAsCompleted && <span style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#16a34a', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', fontWeight: '700' }}>Completed</span>}
                      {!showAsCompleted && isScheduledOrUpcoming && <span style={{ background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', fontWeight: '700' }}>Scheduled</span>}
                    </div>
                    <p style={{ margin: '0 0 14px 0', color: '#475569', fontSize: '14px' }}>Allotted Time Window: <strong style={{ color: '#0284c7' }}>{displayDuration} Minutes</strong></p>
                    {!showAsCompleted && isScheduledOrUpcoming && <div style={{ background: 'rgba(2, 132, 199, 0.05)', border: '1px solid rgba(2, 132, 199, 0.15)', padding: '10px 14px', borderRadius: '8px', color: '#0284c7', fontSize: '13px' }}>⏰ Opens on <strong>{formattedDate}</strong> at <strong>{formattedTime}</strong></div>}
                    {showAsCompleted && (
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '6px' }}>
                        {exam.attempt_id ? (
                          <>
                            <span style={{ color: '#22c55e', fontSize: '13px', fontWeight: '600' }}>✓ Evaluation Complete</span>
                            <button 
                              onClick={() => navigate(`/review/${exam.attempt_id}`)}
                              style={{ padding: '4px 10px', background: 'rgba(2, 132, 199, 0.1)', border: '1px solid rgba(2, 132, 199, 0.2)', color: '#0284c7', borderRadius: '4px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                            >
                              View Script 📄
                            </button>
                          </>
                        ) : (
                          <span style={{ color: '#ef4444', fontSize: '13px', fontWeight: '600' }}>✕ Window Expired (Missed)</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    {!showAsCompleted && exam.status === 'Active' && <button onClick={() => handleAttemptLaunchGate(exam)} style={{ backgroundColor: '#0284c7', color: '#fff', border: 'none', padding: '14px 32px', borderRadius: '8px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>Launch Assessment </button>}
                    {!showAsCompleted && isScheduledOrUpcoming && <button onClick={() => handleAttemptLaunchGate(exam)} style={{ backgroundColor: '#e2e8f0', color: '#94a3b8', border: 'none', padding: '14px 32px', borderRadius: '8px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>Time Locked</button>}
                    {showAsCompleted && <button onClick={() => handleAttemptLaunchGate(exam)} style={{ backgroundColor: '#f1f5f9', color: '#cbd5e1', border: '1px solid #cbd5e1', padding: '12px 28px', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>Unavailable</button>}
                  </div>
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}