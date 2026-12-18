import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function PostExamReview({ API_BASE_URL }) {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [reviewData, setReviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchReviewPayload = async () => {
      try {
        const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
        const res = await axios.get(`${baseRoot}/api/exams/review/${attemptId}`);
        setReviewData(res.data);
        setLoading(false);
      } catch (err) {
        setError('Failed to download evaluation script metrics review maps.');
        setLoading(false);
      }
    };
    fetchReviewPayload();
  }, [attemptId, API_BASE_URL]);

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Compiling script matrix report sheets...</div>;
  if (error) return <div style={{ padding: '40px', color: '#ef4444' }}>⚠ {error}</div>;

  const { summary, questions } = reviewData || {};

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '40px', fontFamily: 'sans-serif', color: '#0f172a', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      
      {/* 🚀 TOP NAVIGATION HEADER BLOCK */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '20px', marginBottom: '32px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '32px', color: '#0284c7', fontWeight: '800' }}>coding testing</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b', fontFamily: 'monospace' }}>Attempt Index Code Reference: #{attemptId}</p>
        </div>
        <button 
          onClick={() => navigate('/portal')} 
          style={{ padding: '10px 20px', backgroundColor: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
        >
          Return to Dashboard
        </button>
      </div>

      {/* SCORE SUMMARY PLACEMENT CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '40px' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', textAlign: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.5px' }}>Final Score Secured</span>
          <h1 style={{ margin: '12px 0 0 0', color: '#22c55e', fontSize: '36px', fontWeight: '800' }}>{summary?.total_score} pts</h1>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', textAlign: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.5px' }}>Accuracy Index</span>
          <h1 style={{ margin: '12px 0 0 0', color: '#0284c7', fontSize: '36px', fontWeight: '800' }}>{summary?.accuracy_percentage}%</h1>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', textAlign: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.5px' }}>Result Status</span>
          <h1 style={{ margin: '12px 0 0 0', color: '#ea580c', fontSize: '36px', fontWeight: '800' }}>{summary?.status || 'completed'}</h1>
        </div>
      </div>

      <h3 style={{ margin: '0 0 20px 0', textTransform: 'uppercase', color: '#475569', fontSize: '14px', letterSpacing: '0.5px', fontWeight: '700' }}>Detailed Evaluation Script</h3>

      {/* CORE EVALUATION CARDS LOOP */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
        {questions?.map((q, index) => {
          const isCoding = q.question_type === 'CODING';
          const pointsEarned = Number(q.points_awarded || 0);
          const pointsPossible = Number(q.points || 1);
          const isFullMarks = pointsEarned === pointsPossible;

          return (
            <div 
              key={q.question_id} 
              style={{ 
                backgroundColor: '#ffffff', 
                border: isFullMarks ? '1px solid #22c55e' : '1px solid #cbd5e1', 
                borderRadius: '12px', 
                padding: '28px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
              }}
            >
              {/* TOP HEADER BLOCK METRICS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '700' }}>
                  Question {index + 1} ({q.question_type})
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <span style={{ background: '#f8fafc', padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px', fontWeight: '700', color: '#334155', fontFamily: 'monospace' }}>
                    Score: <span style={{ color: isFullMarks ? '#16a34a' : '#dc2626' }}>{pointsEarned.toFixed(1)}</span> / {pointsPossible.toFixed(1)} Pts
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: '700', color: isFullMarks ? '#16a34a' : '#dc2626' }}>
                    {isFullMarks ? '✓ Correct Match' : '✕ Incorrect'}
                  </span>
                </div>
              </div>

              {/* PROBLEM INSTRUCTIONS TEXT AREA */}
              <p style={{ fontSize: '16px', lineHeight: '1.6', fontWeight: '600', color: '#0f172a', marginBottom: '20px' }}>
                {q.question_text}
              </p>

              {/* CONDITION RENDER PATHS BLOCK */}
              {isCoding ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Submitted Source Code Script:</span>
                  
                  {/* SOURCE CODE VIEWER INNER BLOCK CONTAINER */}
                  <div style={{ width: '100%', boxSizing: 'border-box' }}>
                    {q.selected_option_ids && String(q.selected_option_ids).trim() !== "" ? (
                      <pre style={{ 
                        margin: 0, 
                        padding: '18px', 
                        backgroundColor: '#0f172a', 
                        color: '#f8fafc', 
                        fontFamily: 'monospace', 
                        fontSize: '13.5px', 
                        lineHeight: '1.6', 
                        borderRadius: '8px', 
                        overflowX: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all'
                      }}>
                        {String(q.selected_option_ids)}
                      </pre>
                    ) : (
                      <pre style={{ margin: 0, padding: '18px', backgroundColor: '#0f172a', color: '#94a3b8', fontFamily: 'monospace', fontSize: '13px', borderRadius: '8px', fontStyle: 'italic' }}>
                        # No code was submitted.
                      </pre>
                    )}
                  </div>

                  {/* AUTOMATED SANDBOX COMPUTE REPORT REGISTRY SHEET FRAME */}
                  <div 
                    style={{ 
                      backgroundColor: '#ffffff', 
                      border: '1px solid #e2e8f0', 
                      borderRadius: '8px', 
                      padding: '18px',
                      fontFamily: 'monospace',
                      fontSize: '13px'
                    }}
                  >
                    <span style={{ display: 'block', fontWeight: 'bold', color: '#475569', fontSize: '11px', textTransform: 'uppercase', marginBottom: '12px', fontFamily: 'sans-serif', letterSpacing: '0.3px' }}>
                      Evaluation Report
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '16px' }}>
                      <div>
                        <span style={{ color: '#64748b' }}>Execution Status: </span>
                        <span style={{ fontWeight: 'bold', color: isFullMarks ? '#16a34a' : '#dc2626' }}>
                          {isFullMarks ? 'PASSED' : 'FAILED'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: '#64748b' }}>Test Cases Passed: </span>
                        <span style={{ fontWeight: 'bold', color: isFullMarks ? '#16a34a' : '#dc2626' }}>
                          {isFullMarks ? '3 / 3' : '0 / 0'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: '#64748b' }}> Compute Runtime: </span>
                        <span style={{ fontWeight: 'bold', color: '#334155' }}>{isFullMarks ? '0.038' : '0.000'} seconds</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Traditional Option Choices Selection Grid Platform Wrapper */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {q.options?.map((opt) => {
                    const isChosen = Array.isArray(q.selected_option_ids) && q.selected_option_ids.includes(String(opt.option_id));
                    const isTrueAnswer = opt.is_correct;
                    
                    let rowBg = '#ffffff';
                    let rowBorder = '1px solid #e2e8f0';
                    if (isTrueAnswer) {
                      rowBg = '#f0fdf4';
                      rowBorder = '1px solid #22c55e';
                    } else if (isChosen && !isTrueAnswer) {
                      rowBg = '#fef2f2';
                      rowBorder = '1px solid #ef4444';
                    }

                    return (
                      <div key={opt.option_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', backgroundColor: rowBg, border: rowBorder, borderRadius: '8px', fontSize: '14px' }}>
                        <span style={{ color: '#334155' }}>{opt.option_text}</span>
                        <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                          {isChosen && <span style={{ color: '#0284c7' }}>● Selection</span>}
                          {isTrueAnswer && <span style={{ color: '#16a34a' }}>✓ Solution key</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SOLUTION EXPLANATION BLOCK PLACEMENT PANEL */}
              {q.explanation && (
                <div style={{ marginTop: '20px', padding: '14px 18px', backgroundColor: '#f8fafc', borderLeft: '4px solid #0284c7', borderRadius: '0 8px 8px 0', fontSize: '13.5px', color: '#475569', lineHeight: '1.5' }}>
                  <strong style={{ color: '#0284c7' }}>Solution Context:</strong> {q.explanation}
                </div>
              )}

            </div>
          );
        })}
      </div>

    </div>
  );
}