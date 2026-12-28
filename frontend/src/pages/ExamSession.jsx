import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom'; 
import axios from 'axios';

export default function ExamSession({ 
  API_BASE_URL, 
  scheduleId: scheduleIdProp, 
  examDuration, 
  currentUser: currentUserProp, 
  onExitSession 
}) {
  const navigate = useNavigate();
  const params = useParams();
  const scheduleId = params.scheduleId || scheduleIdProp;

  const currentUser = currentUserProp || (() => {
    try { return JSON.parse(localStorage.getItem('cbt_session_user') || 'null'); } catch { return null; }
  })();
  
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isTimeLocked, setIsTimeLocked] = useState(false);
  const [lockMessage, setLockMessage] = useState('');
  const [examTitleText, setExamTitleText] = useState('');
  const [isAlreadySubmittedState, setIsAlreadySubmittedState] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [visitedIndices, setVisitedIndices] = useState(new Set([0]));
  const [markedForReview, setMarkedForReview] = useState(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [scoreSheet, setScoreSheet] = useState(null); 
  const [isInitialized, setIsInitialized] = useState(false);

  const [isCodeRunning, setIsCodeRunning] = useState(false);
  const [codeRunResults, setCodeRunResults] = useState({}); 

  const questionArrivalTime = useRef(Date.now());
  const attemptStorageKey = `exam_attempt_id_${scheduleId}_${currentUser?.id}`;
  const clockStorageKey = `exam_seconds_left_${scheduleId}_${currentUser?.id}`;
  const [attemptId, setAttemptId] = useState(() => localStorage.getItem(attemptStorageKey) || null);
  const [secondsLeft, setSecondsLeft] = useState(0); 

  useEffect(() => {
    let isMounted = true;
    const initializeExamSession = async () => {
      try {
        if (!isMounted) return;
        if (!currentUser?.id) { navigate('/'); return; }
        if (localStorage.getItem(`${attemptStorageKey}_submitted`) === 'true') {
          setIsAlreadySubmittedState(true); setLoading(false); return;
        }

        const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
        const res = await axios.post(`${baseRoot}/api/exams/${scheduleId}/start`, { candidate_id: currentUser?.id });
        
        if (res.data) {
          if (res.data.success === false || res.data.error) {
            setErrorMessage(res.data.error || 'Failed to authorize session.');
            setLoading(false); return;
          }
          setExamTitleText(res.data.exam_title || "Assessment Session");

          if (res.data.is_locked) {
            setIsTimeLocked(true); setLockMessage("not started yet"); setLoading(false); return;
          }
          if (res.data.already_submitted) {
            setIsAlreadySubmittedState(true); setLoading(false); return;
          }

          const serverAttemptId = res.data.attempt_id;
          if (serverAttemptId) {
            localStorage.setItem(attemptStorageKey, serverAttemptId.toString());
            setAttemptId(serverAttemptId.toString()); 
          }

          setQuestions(res.data.questions || []);
          if (res.data.questions) {
            const initialSelections = {};
            res.data.questions.forEach(q => {
              if (q.cached_answer) initialSelections[q.question_id] = q.cached_answer;
              else if (q.question_type === 'CODING' && q.coding_metadata) {
                initialSelections[q.question_id] = q.coding_metadata.starter_code;
              }
            });
            setSelectedAnswers(initialSelections);
          }

          const savedTime = localStorage.getItem(clockStorageKey);
          setSecondsLeft(savedTime ? parseInt(savedTime, 10) : (res.data.exam_duration || 60) * 60);
          setIsInitialized(true); setLoading(false); 
        }
      } catch (err) { 
        // 🚀 FIXED: Captures backend 500 error payloads correctly instead of leaving an empty layout
        setErrorMessage(err.response?.data?.error || 'Authorization failed. Database initialization transaction crashed.'); 
        setLoading(false); 
      }
    };
    initializeExamSession();
    return () => { isMounted = false; };
  }, [scheduleId]);

  useEffect(() => {
    if (loading || errorMessage || isSubmitting || scoreSheet || !isInitialized || isTimeLocked) return;
    if (secondsLeft <= 0) { executeFinalSubmission(true); return; }
    const timerInterval = setInterval(() => {
      setSecondsLeft((prev) => {
        const nextTime = Math.max(0, prev - 1);
        localStorage.setItem(clockStorageKey, nextTime.toString());
        return nextTime;
      });
    }, 1000);
    return () => clearInterval(timerInterval);
  }, [secondsLeft, isInitialized]);

  useEffect(() => {
    if (scoreSheet) {
      const redirectTimeout = setTimeout(() => {
        const absoluteAttemptId = attemptId || localStorage.getItem(attemptStorageKey);
        if (onExitSession) onExitSession();
        navigate(`/review/${absoluteAttemptId}`);
      }, 2500); 
      return () => clearTimeout(redirectTimeout);
    }
  }, [scoreSheet, navigate, attemptId, onExitSession]);

  const handleTypingResponse = async (questionId, typedText) => {
    setSelectedAnswers(prev => ({ ...prev, [questionId]: typedText }));
    try {
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      const timeSpentSeconds = Math.round((Date.now() - questionArrivalTime.current) / 1000);
      await axios.post(`${baseRoot}/api/exams/save-answer`, { 
        attempt_id: attemptId || localStorage.getItem(attemptStorageKey), 
        question_id: questionId, option_id: typedText, time_spent_seconds: timeSpentSeconds 
      });
    } catch (err) { console.error(err); }
  };

  const handleSelectOption = async (questionId, optionId) => {
    let nextValue = optionId.toString();
    setSelectedAnswers(prev => ({ ...prev, [questionId]: nextValue }));
    try {
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      await axios.post(`${baseRoot}/api/exams/save-answer`, { 
        attempt_id: attemptId || localStorage.getItem(attemptStorageKey), 
        question_id: questionId, option_id: nextValue, time_spent_seconds: 0 
      });
    } catch (err) { console.error(err); }
  };

  const handleClearSelection = async (questionId) => {
    setSelectedAnswers(prev => { const updated = { ...prev }; delete updated[questionId]; return updated; });
    try {
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      await axios.post(`${baseRoot}/api/exams/save-answer`, { attempt_id: attemptId || localStorage.getItem(attemptStorageKey), question_id: questionId, option_id: "" });
    } catch (err) { console.error(err); }
  };

  const handleToggleMarkForReview = (questionId) => {
    setMarkedForReview(prev => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleNavigateIndex = (nextIndex) => {
    if (nextIndex >= 0 && nextIndex < questions.length) {
      questionArrivalTime.current = Date.now();
      setVisitedIndices(prev => new Set(prev).add(nextIndex));
      setCurrentIndex(nextIndex);
    }
  };

  const handleExecuteCode = async (questionId) => {
    if (isCodeRunning) return;
    setIsCodeRunning(true);
    
    setCodeRunResults(prev => ({
      ...prev,
      [questionId]: { loading: true }
    }));
    
    const submittedCode = selectedAnswers[questionId] || "";
    const activeAttemptContext = attemptId || localStorage.getItem(attemptStorageKey);

    try {
      const cleanApiRoot = API_BASE_URL.replace(/\/$/, '');
      const res = await axios.post(`${cleanApiRoot}/questions/evaluate-coding`, { 
        candidate_id: currentUser?.id, 
        attempt_id: activeAttemptContext,
        exam_id: scheduleId, 
        question_id: questionId, 
        submitted_code: submittedCode 
      });

      // 🔧 FIXED: the live backend returns results nested under `evaluation`
      // (e.g. { evaluation: { is_correct, tests_passed, total_tests }, ... }),
      // not as flat top-level fields. Read from there first, falling back to
      // top-level fields for compatibility with any other backend variant.
      const evalData = res.data.evaluation || res.data;
      const isPassed = evalData.is_correct === true || evalData.status === 'PASSED';
      const passCount = evalData.tests_passed !== undefined ? evalData.tests_passed : (evalData.passed_count || 0);
      const totalCount = evalData.total_tests !== undefined ? evalData.total_tests : (evalData.total_cases || 3);
      const statusLabel = evalData.status || (isPassed ? "PASSED" : "FAILED");
      const errorMsg = evalData.error_message || evalData.error || res.data.error_message || res.data.error;

      setCodeRunResults(prev => ({ 
        ...prev, 
        [questionId]: { 
          loading: false, 
          status: statusLabel, 
          tests_passed: passCount, 
          total_tests: totalCount, 
          error: errorMsg 
        } 
      }));

      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      const timeSpentSeconds = Math.round((Date.now() - questionArrivalTime.current) / 1000);
      await axios.post(`${baseRoot}/api/exams/save-answer`, { 
        attempt_id: activeAttemptContext, 
        question_id: questionId, 
        option_id: submittedCode, 
        is_correct: isPassed, 
        tests_passed: passCount, 
        total_tests: totalCount, 
        time_spent_seconds: timeSpentSeconds 
      });

    } catch (err) { 
      console.error("Sandbox Execution Error Details: ", err);
      setCodeRunResults(prev => ({ 
        ...prev, 
        [questionId]: { loading: false, status: "API_ERROR", error: err.response?.data?.error || "Sandbox evaluation error context." } 
      })); 
    } finally { setIsCodeRunning(false); }
  };

  const executeFinalSubmission = async (isTimeout = false) => {
    if (isSubmitting) return;
    
    const currentAttempt = attemptId || localStorage.getItem(attemptStorageKey);
    if (!currentAttempt) {
      console.error("No attempt_id found - exam session may not have started properly");
      setErrorMessage("Exam session expired. Please restart the exam.");
      setLoading(false);
      return;
    }
    
    setIsSubmitting(true);
    try {
      const baseRoot = API_BASE_URL.replace(/\/api$/, '').replace(/\/$/, '');
      const res = await axios.post(`${baseRoot}/api/exams/${currentAttempt}/submit`, { timeout: isTimeout });
      
      localStorage.setItem(`${attemptStorageKey}_submitted`, 'true');
      localStorage.removeItem(clockStorageKey);
      
      setScoreSheet({ score: res.data?.score ?? 0.0 });
    } catch (err) { 
      console.error("Finalization submission failure: ", err);
      setErrorMessage(err.response?.data?.error || "Failed to submit exam. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitExamSession = () => {
    setShowConfirmDialog(true);
  };

  const formatTimeClock = (totalSeconds) => {
    if (totalSeconds <= 0) return "00:00";
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return [
      hrs > 0 ? String(hrs).padStart(2, '0') : null,
      String(mins).padStart(2, '0'),
      String(secs).padStart(2, '0')
    ].filter(Boolean).join(':');
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Syncing Portal Database Records...</div>;
  if (errorMessage) return <div style={{ padding: '40px', color: 'red' }}>⚠ {errorMessage}</div>;

  const currentQuestion = questions[currentIndex];
  const isCoding = currentQuestion?.question_type === 'CODING';
  const codingTextValue = selectedAnswers[currentQuestion?.question_id] || "";
  const isMarked = currentQuestion ? markedForReview.has(currentQuestion.question_id) : false;
  const hasAnswered = currentQuestion ? selectedAnswers[currentQuestion.question_id] !== undefined && selectedAnswers[currentQuestion.question_id] !== "" : false;

  return (
    <div style={{ display: 'flex', fontFamily: 'sans-serif', flexDirection: 'column', height: '100vh', width: '100vw', backgroundColor: '#f1f5f9', color: '#0f172a' }}>
      <header style={{ height: '70px', backgroundColor: '#ffffff', borderBottom: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 32px' }}>
        <h2>{examTitleText}</h2>
        <div>
          <span style={{ fontSize: '18px', fontWeight: 'bold', fontFamily: 'monospace' }}>{formatTimeClock(secondsLeft)}</span>
          <button onClick={handleSubmitExamSession} style={{ marginLeft: '20px', backgroundColor: '#22c55e', color: '#fff', padding: '10px 20px', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Submit Assessment</button>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <main style={{ flex: 1, padding: '40px', backgroundColor: '#f8fafc', overflowY: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          {currentQuestion && (
            <div style={{ maxWidth: isCoding ? '95%' : '800px', width: '100%', margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
                <span style={{ background: '#e2e8f0', color: '#334155', padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '700' }}>Question {currentIndex + 1} of {questions.length}</span>
                <span>Weight: <strong style={{ color: '#0284c7' }}>{currentQuestion.points} Pts</strong></span>
              </div>
              
              {isCoding && (
                <h2 style={{ fontSize: '18px', color: '#0f172a', marginBottom: '16px' }}>
                  {currentQuestion.coding_metadata ? currentQuestion.coding_metadata.problem_title : "Problem Statement"}
                </h2>
              )}
              
              <p style={{ backgroundColor: '#f1f5f9', padding: '16px', borderRadius: '8px', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-wrap', border: '1px solid #cbd5e1', color: '#334155' }}>
                {currentQuestion.question_text}
              </p>
              
              {isCoding ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '20px' }}>
                  <textarea 
                    value={codingTextValue}
                    onChange={(e) => handleTypingResponse(currentQuestion.question_id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab') {
                        e.preventDefault();
                        const start = e.target.selectionStart;
                        const newValue = codingTextValue.substring(0, start) + "    " + codingTextValue.substring(e.target.selectionEnd);
                        handleTypingResponse(currentQuestion.question_id, newValue);
                        setTimeout(() => { e.target.selectionStart = e.target.selectionEnd = start + 4; }, 0);
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        const start = e.target.selectionStart;
                        const lines = codingTextValue.substring(0, start).split('\n');
                        const currentLine = lines[lines.length - 1];
                        const indentation = currentLine.match(/^(\s*)/)?.[1] || '';
                        const extraIndent = currentLine.trim().endsWith(':') ? '    ' : '';
                        const totalIndent = indentation + extraIndent;
                        const newValue = codingTextValue.substring(0, start) + '\n' + totalIndent + codingTextValue.substring(e.target.selectionEnd);
                        handleTypingResponse(currentQuestion.question_id, newValue);
                        setTimeout(() => { e.target.selectionStart = e.target.selectionEnd = start + 1 + totalIndent.length; }, 0);
                      }
                    }}
                    spellCheck="false"
                    style={{ 
                      width: '100%', 
                      height: '350px', 
                      padding: '16px', 
                      backgroundColor: '#ffffff', 
                      color: '#0f172a', 
                      fontFamily: 'monospace', 
                      fontSize: '14px', 
                      lineHeight: '1.5',
                      border: '1px solid #cbd5e1', 
                      borderRadius: '8px', 
                      outline: 'none',
                      resize: 'vertical'
                    }}
                  />
                  
                  <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '16px', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <h4 style={{ margin: 0, fontSize: '13px', color: '#475569', textTransform: 'uppercase', fontWeight: '800' }}>Sandbox Console</h4>
                      <button onClick={() => handleExecuteCode(currentQuestion.question_id)} disabled={isCodeRunning} style={{ background: '#0284c7', color: '#fff', padding: '8px 16px', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                        {isCodeRunning ? 'Running Validation...' : '▶ Run Verification'}
                      </button>
                    </div>
                    {codeRunResults[currentQuestion.question_id] && (
                      <pre style={{ margin: 0, background: '#f1f5f9', padding: '12px', borderRadius: '6px', fontFamily: 'monospace', fontSize: '13px', border: '1px solid #cbd5e1', color: '#1e293b' }}>
                        {codeRunResults[currentQuestion.question_id].loading ? (
                          <span style={{ color: '#0284c7', fontWeight: 'bold' }}>Evaluating solution script against hidden test cases...</span>
                        ) : (
                          <>
                            Status: <span style={{ fontWeight: 'bold', color: codeRunResults[currentQuestion.question_id].status === 'PASSED' ? '#16a34a' : '#dc2626' }}>{codeRunResults[currentQuestion.question_id].status}</span>
                            <span> | Passed: {codeRunResults[currentQuestion.question_id].tests_passed} / {codeRunResults[currentQuestion.question_id].total_tests || 3}</span>
                            {codeRunResults[currentQuestion.question_id].error && `\nError Output: ${codeRunResults[currentQuestion.question_id].error}`}
                          </>
                        )}
                      </pre>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}>
                  {currentQuestion.options.map(opt => (
                    <label key={opt.option_id} style={{ display: 'flex', alignItems: 'center', padding: '16px', border: '1px solid #cbd5e1', borderRadius: '8px', backgroundColor: '#ffffff', cursor: 'pointer' }}>
                      <input type="radio" name="opts" checked={String(selectedAnswers[currentQuestion.question_id]) === String(opt.option_id)} onChange={() => handleSelectOption(currentQuestion.question_id, opt.option_id)} style={{ width: '18px', height: '18px', accentColor: '#0284c7' }} />
                      <span style={{ marginLeft: '12px', fontSize: '14px', color: '#1e293b' }}>{opt.option_text}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          
          <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: '24px', display: 'flex', justifyContent: 'space-between', maxWidth: isCoding ? '95%' : '800px', width: '100%', margin: '24px auto 0 auto' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => handleToggleMarkForReview(currentQuestion?.question_id)} style={{ background: isMarked ? '#eab308' : 'transparent', color: isMarked ? '#0f172a' : '#d97706', border: '1px solid #eab308', padding: '10px 20px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}>{isMarked ? '✓ Flagged' : '⚑ Mark'}</button>
              {hasAnswered && <button onClick={() => handleClearSelection(currentQuestion?.question_id)} style={{ background: 'transparent', color: '#475569', border: '1px solid #cbd5e1', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}>Clear</button>}
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => handleNavigateIndex(currentIndex - 1)} disabled={currentIndex === 0} style={{ padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}>◀ Previous</button>
              <button onClick={() => handleNavigateIndex(currentIndex + 1)} disabled={currentIndex === questions.length - 1} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}>Next ▶</button>
            </div>
          </div>
        </main>

        <aside style={{ width: '240px', backgroundColor: '#ffffff', borderLeft: '1px solid #cbd5e1', padding: '20px', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '12px', color: '#475569', textTransform: 'uppercase', fontWeight: '700' }}>Question Palette</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {questions.map((q, idx) => {
              const questionAns = selectedAnswers[q.question_id];
              const isQuestionAnswered = (questionAns !== undefined && questionAns !== "") && !(q.question_type === 'CODING' && questionAns === q.coding_metadata?.starter_code);
              
              let boxBackground = '#cbd5e1'; 
              let boxColor = '#334155';
              if (idx === currentIndex) { boxBackground = '#38bdf8'; boxColor = '#fff'; }
              else if (markedForReview.has(q.question_id)) { boxBackground = '#eab308'; boxColor = '#fff'; }
              else if (isQuestionAnswered) { boxBackground = '#22c55e'; boxColor = '#fff'; }
              else if (visitedIndices.has(idx)) { boxBackground = '#f87171'; boxColor = '#fff'; }

              return (
                <button key={q.question_id} onClick={() => handleNavigateIndex(idx)} style={{ width: '40px', height: '40px', backgroundColor: boxBackground, color: boxColor, border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>{idx + 1}</button>
              );
            })}
          </div>
        </aside>
      </div>

      {showConfirmDialog && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '32px', borderRadius: '12px', textAlign: 'center', maxWidth: '400px', width: '90%' }}>
            <h3>Confirm Final Submission?</h3>
            <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '24px' }}>This action is irreversible.</p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => setShowConfirmDialog(false)} style={{ flex: 1, padding: '12px', border: '1px solid #cbd5e1', background: 'transparent', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
              <button onClick={() => { setShowConfirmDialog(false); executeFinalSubmission(false); }} style={{ flex: 1, padding: '12px', backgroundColor: '#22c55e', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Submit</button>
            </div>
          </div>
        </div>
      )}

      {scoreSheet && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', zIndex: 20000 }}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}></div>
          <h2 style={{ color: '#0f172a', fontSize: '24px', fontWeight: '700', marginBottom: '8px' }}>Exam Submitted Successfully!</h2>
          <p style={{ color: '#64748b', fontSize: '14px' }}>Redirecting to answer script view matrix...</p>
          <h1 style={{ color: '#0284c7', fontSize: '48px', margin: '12px 0' }}>{Number(scoreSheet.score).toFixed(1)} Pts</h1>
          
          <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
            <span style={{ width: '8px', height: '8px', backgroundColor: '#0284c7', borderRadius: '50%', display: 'inline-block', animation: 'pulse 1.2s infinite ease-in-out' }}></span>
            <span style={{ width: '8px', height: '8px', backgroundColor: '#0284c7', borderRadius: '50%', display: 'inline-block', animation: 'pulse 1.2s infinite ease-in-out', animationDelay: '0.2s' }}></span>
            <span style={{ width: '8px', height: '8px', backgroundColor: '#0284c7', borderRadius: '50%', display: 'inline-block', animation: 'pulse 1.2s infinite ease-in-out', animationDelay: '0.4s' }}></span>
          </div>
        </div>
      )}
    </div>
  );
}