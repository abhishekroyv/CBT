import React, { useState, useEffect } from 'react';
import axios from 'axios';
import GradingLedger from '../pages/GradingLedger';

export default function AnalyticsDashboard({ API_BASE_URL, studentSubmissions: inheritedSubmissions }) {
  const [analytics, setAnalytics] = useState([]);
  const [liveSubmissions, setLiveSubmissions] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [loading, setLoading] = useState(true);

  // --- PRIVILEGED WORKSPACE DETAILED CODE VIEWER OVERLAY STATES ---
  const [viewingQuestionId, setViewingQuestionId] = useState(null);
  const [viewingQuestionPrompt, setViewingQuestionPrompt] = useState('');
  const [candidateCodes, setCandidateCodes] = useState([]);
  const [loadingCodes, setLoadingLoadingCodes] = useState(false);

  useEffect(() => {
    const fetchAnalyticsAndLeaderboard = async () => {
      try {
        const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
        
        // 1. Fetch Question Analytics Telemetry
        const analyticsRes = await axios.get(`${baseRoot}/api/exams/analytics/questions`);
        if (Array.isArray(analyticsRes.data)) {
          setAnalytics(analyticsRes.data);
          if (analyticsRes.data.length > 0 && !selectedExamId) {
            setSelectedExamId(String(analyticsRes.data[0].exam_id));
          }
        }

        // 2. Refresh submission maps directly to guarantee sync data states
        const submissionsRes = await axios.get(`${baseRoot}/api/exams/submissions`);
        
        if (submissionsRes.data && submissionsRes.data.success && submissionsRes.data.data && Array.isArray(submissionsRes.data.data.submissions)) {
          setLiveSubmissions(submissionsRes.data.data.submissions);
        } else if (submissionsRes.data && submissionsRes.data.data && Array.isArray(submissionsRes.data.data)) {
          setLiveSubmissions(submissionsRes.data.data);
        } else if (Array.isArray(submissionsRes.data)) {
          setLiveSubmissions(submissionsRes.data);
        }
      } catch (err) {
        console.error("[-] Error pulling telemetry matrices:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalyticsAndLeaderboard();
  }, [API_BASE_URL]);

  const uniqueExams = Array.from(
    new Map(analytics.map(item => [item.exam_id, item.exam_title])).entries()
  );

  const activeSubmissionsPool = liveSubmissions.length > 0 ? liveSubmissions : (inheritedSubmissions || []);

  const filteredSubmissions = activeSubmissionsPool.filter(sub => {
    return selectedExamId && uniqueExams.find(([id, title]) => String(id) === selectedExamId && title === sub.exam_title);
  });

  const filteredQuestions = analytics.filter(item => String(item.exam_id) === String(selectedExamId));

  // 🚀 HIGHLY PRIVILEGED: Queries the new admin route to return full visible + hidden test cases
  const handleOpenCodeViewerModal = async (questionId, questionText) => {
    setViewingQuestionId(questionId);
    setViewingQuestionPrompt(questionText);
    setCandidateCodes([]);
    setLoadingLoadingCodes(true);

    try {
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      const codePromises = filteredSubmissions.map(async (sub) => {
        try {
          // Hits your decoupled privileged management route inside exam_admin.py
          const res = await axios.get(`${baseRoot}/api/admin/exams/review/${sub.attempt_id}`);
          const targetQ = res.data?.questions?.find(q => q.question_id === questionId);
          return {
            student_name: res.data?.summary?.student_name || sub.student_name,
            score_obtained: targetQ?.points_awarded ?? 0,
            max_points: targetQ?.points ?? 5,
            submitted_code: targetQ?.selected_option_ids || '',
            test_cases: targetQ?.test_cases_report || []
          };
        } catch {
          return null;
        }
      });

      const resolvedCodes = await Promise.all(codePromises);
      setCandidateCodes(resolvedCodes.filter(c => c !== null));
    } catch (err) {
      console.error("[-] Failed compiling admin privileged telemetry script:", err);
    } finally {
      setLoadingLoadingCodes(false);
    }
  };

  const getDifficultyColor = (level) => {
    if (level === 'Easy') return '#27ae60';
    if (level === 'Medium') return '#d35400';
    return '#c0392b';
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#0284c7', fontFamily: 'sans-serif' }}>
        Compiling logs and calculating question difficulty thresholds...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <label style={{ fontSize: '14px', fontWeight: '700', color: '#334155', textTransform: 'uppercase' }}>Select Target Assessment:</label>
        <select 
          value={selectedExamId} 
          onChange={(e) => setSelectedExamId(e.target.value)}
          style={{ padding: '10px 16px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '8px', outline: 'none', fontWeight: '600', flex: 1 }}
        >
          {uniqueExams.length === 0 ? (
            <option value="">No exam submission detected</option>
          ) : (
            uniqueExams.map(([id, title]) => (
              <option key={id} value={String(id)}>{title} (ID: #{id})</option>
            ))
          )}
        </select>
      </div>

      <GradingLedger studentSubmissions={filteredSubmissions} API_BASE_URL={API_BASE_URL} />

      {filteredQuestions.length === 0 ? (
        <div style={{ padding: '40px', backgroundColor: '#ffffff', border: '2px dashed #cbd5e1', borderRadius: '12px', textAlign: 'center', color: '#64748b' }}>
          No responses have been submitted under this assessment yet.
        </div>
      ) : (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '28px', borderRadius: '12px' }}>
          <div style={{ marginBottom: '20px', borderBottom: '1px solid #cbd5e1', paddingBottom: '12px' }}>
            <h3 style={{ color: '#0f172a', margin: '0 0 4px 0', fontSize: '18px', fontWeight: '700' }}>Average Question Duration Data</h3>
            <p style={{ color: '#475569', fontSize: '13px', margin: 0 }}>Measures the exact duration candidates needed to process and submit each individual question.</p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', color: '#1e293b', fontSize: '14px', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #cbd5e1', color: '#0284c7', fontWeight: '700', fontSize: '12px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px' }}>Q-ID</th>
                  <th style={{ padding: '12px' }}>Type</th>
                  <th style={{ padding: '12px' }}>Category</th>
                  <th style={{ padding: '12px' }}>Question Prompt</th>
                  <th style={{ padding: '12px' }}>Difficulty</th>
                  <th style={{ padding: '12px', textAlign: 'right' }}>Avg Duration</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.map((item) => {
                  const isCodingQ = item.question_type === 'CODING' || item.topic_name === 'CODING';
                  return (
                    <tr key={item.question_id} style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: 'rgba(241, 245, 249, 0.3)' }}>
                      <td style={{ padding: '14px', fontFamily: 'monospace', color: '#64748b' }}>#{item.question_id}</td>
                      <td style={{ padding: '14px' }}>
                        <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700', backgroundColor: isCodingQ ? 'rgba(2, 132, 199, 0.1)' : 'rgba(100, 116, 139, 0.1)', color: isCodingQ ? '#0284c7' : '#475569' }}>
                          {item.question_type || (isCodingQ ? 'CODING' : 'GENERIC')}
                        </span>
                      </td>
                      <td style={{ padding: '14px', fontWeight: '600' }}>{item.topic_name}</td>
                      <td style={{ padding: '14px', color: '#475569', maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.question_text}</td>
                      <td style={{ padding: '14px', fontWeight: '700', color: getDifficultyColor(item.difficulty) }}>{item.difficulty}</td>
                      <td style={{ padding: '14px', textAlign: 'right', fontWeight: '700', color: item.average_duration_seconds > 90 ? '#ef4444' : '#0284c7', fontFamily: 'monospace' }}>{item.average_duration_seconds}s</td>
                      <td style={{ padding: '14px', textAlign: 'center' }}>
                        {isCodingQ ? (
                          <button
                            onClick={() => handleOpenCodeViewerModal(item.question_id, item.question_text)}
                            style={{ padding: '6px 12px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: '700' }}
                          >
                            View Answers
                          </button>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '11px', fontStyle: 'italic' }}>N/A</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 🚀 PRIVILEGED EVALUATION MODAL OVERLAY SHEET */}
      {viewingQuestionId && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '28px', borderRadius: '12px', width: '850px', maxWidth: '95%', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', color: '#0f172a' }}>Privileged Candidate Evaluation Matrix (Recruiter Panel)</h3>
                <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#475569', fontStyle: 'italic' }}>"{viewingQuestionPrompt}"</p>
              </div>
              <button onClick={() => setViewingQuestionId(null)} style={{ background: 'transparent', border: 'none', color: '#64748b', fontSize: '20px', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {loadingCodes ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#0284c7', fontSize: '14px' }}>Compiling student response sheets and matching assertions...</div>
              ) : candidateCodes.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontStyle: 'italic', border: '1px dashed #cbd5e1', borderRadius: '8px' }}>No answers recorded.</div>
              ) : (
                candidateCodes.map((cand, idx) => {
                  const passedAll = cand.score_obtained > 0;
                  return (
                    <div key={idx} style={{ border: '1px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}>
                      <div style={{ backgroundColor: '#f8fafc', padding: '12px 16px', borderBottom: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '14px', color: '#1e293b' }}>{cand.student_name}</strong>
                        <span style={{ fontSize: '12px', fontWeight: '800', color: passedAll ? '#16a34a' : '#ef4444', backgroundColor: passedAll ? '#f0fdf4' : '#fef2f2', padding: '4px 10px', borderRadius: '20px' }}>
                          Score: {cand.score_obtained}.0 / {cand.max_points}.0 Pts
                        </span>
                      </div>
                      
                      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: '#ffffff' }}>
                        <div>
                          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Submitted Code Script:</span>
                          <pre style={{ margin: 0, padding: '14px', backgroundColor: '#0f172a', color: '#f8fafc', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5', overflowX: 'auto', borderRadius: '6px', whiteSpace: 'pre-wrap' }}>
                            {cand.submitted_code.trim() || '# Candidate left screen blank.'}
                          </pre>
                        </div>

                        {/* PRIVILEGED LOG DATA COMPILER (Always includes hidden test suites) */}
                        <div>
                          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Detailed Test Case Metrics:</span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {cand.test_cases?.map((tc, tIdx) => (
                              <div key={tIdx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span>{tc.passed && passedAll ? '🟢' : '🔴'}</span>
                                  <span style={{ fontSize: '12px', fontFamily: 'monospace', color: '#1e293b' }}>{tc.name}</span>
                                  {tc.hidden && <span style={{ fontSize: '9px', backgroundColor: '#fee2e2', color: '#991b1b', padding: '2px 6px', borderRadius: '4px', fontWeight: '900' }}>HIDDEN TEST KEY</span>}
                                </div>
                                <strong style={{ fontSize: '11px', color: tc.passed && passedAll ? '#16a34a' : '#dc2626' }}>
                                  {tc.passed && passedAll ? 'PASSED' : 'FAILED'}
                                </strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}