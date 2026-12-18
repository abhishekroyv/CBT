import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function QuestionBankTab({
  currentCenterView,
  showQuestionsActive,
  questions,
  badgeColor,
  expandedQuestions,
  setExpandedQuestions,
  handleDeleteQuestion,
  formData,
  setFormData,
  topics,
  options,
  setOptions,
  handleOptionChange,
  handleSaveQuestion,
  setCurrentCenterView,
  setShowQuestionsActive,
  topicsPage,
  setTopicsPage,
  totalTopicsRecords,
  topicsLimit,
  API_BASE_URL
}) {
  // --- LOCAL FILTERING STATES ---
  const [filterTopic, setFilterTopic] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  // --- INTERACTIVE ENHANCED RUNTIME DATA STORAGE HOLDER ---
  const [enrichedCodingData, setEnrichedCodingData] = useState({});

  // 🚀 FRONTEND FIX: Pre-fetch all coding specifications on load to populate titles immediately
  useEffect(() => {
    const preFetchCodingMetadata = async () => {
      try {
        const cleanBaseUrl = (API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
        let targetUrl = `${cleanBaseUrl}/questions/coding`;
        
        if (!cleanBaseUrl.endsWith('/api')) {
          targetUrl = `${cleanBaseUrl}/api/questions/coding`;
        }

        const res = await axios.get(targetUrl);
        if (res.data && res.data.success) {
          const mapping = {};
          res.data.data.forEach(item => {
            mapping[item.question_id] = {
              coding_metadata: item.coding_metadata,
              coding_test_cases: item.coding_test_cases || item.test_cases
            };
          });
          setEnrichedCodingData(mapping);
        }
      } catch (err) {
        console.error("Initial coding metadata pre-fetch failed:", err);
      }
    };

    if (currentCenterView === 'questions' && showQuestionsActive) {
      preFetchCodingMetadata();
    }
  }, [currentCenterView, showQuestionsActive, API_BASE_URL]);

  // --- DYNAMIC FILTER RUNTIME MATRIX ---
  const filteredQuestions = (questions || []).filter(q => {
    const matchesTopic = !filterTopic || String(q.category_id || q.topic_name).toLowerCase().trim() === filterTopic.toLowerCase().trim();
    const matchesDifficulty = !filterDifficulty || String(q.difficulty_level).toLowerCase().trim() === filterDifficulty.toLowerCase().trim();
    const matchesSearch = !searchQuery || String(q.question_text).toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTopic && matchesDifficulty && matchesSearch;
  });

  // --- ACCORDION TOGGLE HOOK (Kept intact for manual refresh if needed) ---
  const handleToggleAccordion = async (qId, qType) => {
    const isNowExpanding = !expandedQuestions[qId];
    setExpandedQuestions(prev => ({ ...prev, [qId]: isNowExpanding }));

    if (isNowExpanding && qType?.toUpperCase().trim() === 'CODING' && !enrichedCodingData[qId]) {
      try {
        const cleanBaseUrl = (API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
        let targetUrl = `${cleanBaseUrl}/questions/coding`;
        
        if (!cleanBaseUrl.endsWith('/api')) {
          targetUrl = `${cleanBaseUrl}/api/questions/coding`;
        }

        const res = await axios.get(targetUrl);
        if (res.data && res.data.success) {
          const targetedQuestion = res.data.data.find(item => item.question_id === qId);
          if (targetedQuestion) {
            setEnrichedCodingData(prev => ({
              ...prev,
              [qId]: {
                coding_metadata: targetedQuestion.coding_metadata,
                coding_test_cases: targetedQuestion.coding_test_cases || targetedQuestion.test_cases
              }
            }));
          }
        }
      } catch (err) {
        console.error("Manual lazy accordion fetch failed:", err);
      }
    }
  };

  return (
    <>
      {currentCenterView === 'questions' && showQuestionsActive && (
        <div>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>Questions</h3>
          
          <div style={{ 
            backgroundColor: '#ffffff', 
            border: '1px solid #cbd5e1', 
            borderRadius: '8px', 
            padding: '16px', 
            marginBottom: '20px', 
            display: 'grid', 
            gridTemplateColumns: '1.5fr 1fr 1fr', 
            gap: '12px',
            alignItems: 'end',
            boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
          }}>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '6px', fontWeight: '700', textTransform: 'uppercase' }}>Search Query</label>
              <input 
                type="text" 
                placeholder="Type query mapping keyword formulas..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '6px', fontWeight: '700', textTransform: 'uppercase' }}>Filter Topic</label>
              <select 
                value={filterTopic} 
                onChange={(e) => setFilterTopic(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px' }}
              >
                <option value="">-- All Categories --</option>
                {topics.map(t => <option key={t.topic_id} value={t.topic_name}>{t.topic_name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '6px', fontWeight: '700', textTransform: 'uppercase' }}>Difficulty Index</label>
              <select 
                value={filterDifficulty} 
                onChange={(e) => setFilterDifficulty(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px' }}
              >
                <option value="">-- All Levels --</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
            {filteredQuestions.length === 0 ? (
              <div style={{ padding: '32px', backgroundColor: '#ffffff', border: '2px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                No active bank records match the specified search difficulty parameters.
              </div>
            ) : (
              filteredQuestions.map((q, idx) => {
                const colors = badgeColor(q.difficulty_level);
                const isExpanded = !!expandedQuestions[q.question_id];
                const isCodingType = q.question_type?.toUpperCase().trim() === 'CODING';

                const runtimeMeta = enrichedCodingData[q.question_id]?.coding_metadata || q.coding_metadata;
                const runtimeTestCases = enrichedCodingData[q.question_id]?.coding_test_cases || q.coding_test_cases || q.test_cases;

                return (
                  <div key={q.question_id} style={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', overflow: 'hidden' }}>
                    <div onClick={() => handleToggleAccordion(q.question_id, q.question_type)} style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontWeight: '700', color: '#0284c7' }}>#{idx + 1}</span>
                        
                        <span style={{ fontSize: '14px', color: '#1e293b', fontWeight: 'normal' }}>
                          {/* 🚀 FIXED: Guaranteed to pull pre-fetched problem_title from separate table metadata seamlessly on load */}
                          {isCodingType ? (
                            <span>{runtimeMeta?.problem_title || q.problem_title || "Coding Task Description"}</span>
                          ) : q.question_type?.toUpperCase().trim() === 'FITB' ? (
                            String(q.question_text).split(/\[blank\]/i).map((part, partIdx, arr) => (
                              <React.Fragment key={partIdx}>
                                {part}
                                {partIdx < arr.length - 1 && (
                                  <span 
                                    style={{ 
                                      display: 'inline-block', 
                                      width: '65px', 
                                      borderBottom: '2px solid #64748b', 
                                      margin: '0 4px',
                                      verticalAlign: 'baseline',
                                      height: '0px'
                                    }} 
                                  />
                                )}
                              </React.Fragment>
                            ))
                          ) : (
                            q.question_text
                          )}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '10px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', backgroundColor: '#e2e8f0', color: '#475569' }}>
                          {q.topic_name || q.category_id || 'General'}
                        </span>
                        <span style={{ fontSize: '10px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px', backgroundColor: colors.bg, color: colors.text }}>{q.difficulty_level}</span>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div style={{ padding: '16px', backgroundColor: '#f1f5f9', borderTop: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        
                        {isCodingType ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                            
                            <div style={{ backgroundColor: '#ffffff', padding: '14px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', lineHeight: '1.5', color: '#334155' }}>
                              <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Full Problem Statement Text</span>
                              {q.question_text}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', backgroundColor: '#ffffff', padding: '12px 14px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                              <div>
                                <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '2px' }}>Target Entrypoint Function</span>
                                <code style={{ fontFamily: 'monospace', color: '#0284c7', fontWeight: '700', fontSize: '13px' }}>
                                  {runtimeMeta?.expected_func || 'None'}()
                                </code>
                              </div>
                              <div>
                                <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '2px' }}>Execution Timeout Constraint</span>
                                <span style={{ fontSize: '13px', color: '#1e293b', fontWeight: '600' }}>
                                  {runtimeMeta?.time_limit_sec || 5} seconds
                                </span>
                              </div>
                            </div>

                            {runtimeMeta?.starter_code && (
                              <div>
                                <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Candidate Starter Code Template</span>
                                <pre style={{ margin: 0, padding: '12px', backgroundColor: '#0f172a', color: '#f8fafc', fontFamily: 'monospace', fontSize: '13px', borderRadius: '6px', overflowX: 'auto', lineHeight: '1.4' }}>
                                  {runtimeMeta.starter_code}
                                </pre>
                              </div>
                            )}

                            <div>
                              <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '6px' }}>Configured Hidden Test Cases Matrix</span>
                              {!runtimeTestCases || runtimeTestCases.length === 0 ? (
                                <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '4px' }}>Loading verification parameters from safe matrix pool...</div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  {runtimeTestCases.map((tc, tcIdx) => (
                                    <div key={tcIdx} style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '10px 12px', fontSize: '13px' }}>
                                      <div style={{ fontWeight: '700', color: '#475569', fontSize: '10px', textTransform: 'uppercase', marginBottom: '4px' }}>Hidden Test Case #{tcIdx + 1}</div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                        <div><span style={{ color: '#64748b', fontWeight: '600' }}>Input Data:</span> <code style={{ fontFamily: 'monospace', background: '#f1f5f9', padding: '1px 4px', borderRadius: '3px' }}>{tc.input_data || tc.input}</code></div>
                                        <div><span style={{ color: '#64748b', fontWeight: '600' }}>Expected Output:</span> <code style={{ fontFamily: 'monospace', background: '#f0fdf4', color: '#16a34a', padding: '1px 4px', borderRadius: '3px', fontWeight: '700' }}>{tc.expected_output || tc.output}</code></div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                          </div>
                        ) : q.question_type?.toUpperCase().trim() === 'FITB' ? (
                          <div style={{ padding: '10px 14px', backgroundColor: 'rgba(2, 132, 199, 0.05)', border: '1px dashed #cbd5e1', borderRadius: '6px' }}>
                            <span style={{ fontSize: '13px', color: '#475569' }}>Designated Solution Key String: </span>
                            <strong style={{ color: '#27ae60', fontFamily: 'monospace', fontSize: '14px' }}>{q.fitb_answer || (q.options && q.options[0]?.option_text) || "None"}</strong>
                          </div>
                        ) : (
                          <ul style={{ margin: 0, paddingLeft: '20px' }}>
                            {(q.options || []).map(o => (
                              <li key={o.option_id} style={{ color: o.is_correct ? '#27ae60' : '#334155', marginBottom: '4px', fontSize: '14px' }}>
                                {o.option_text} {o.is_correct && '✓'} 
                                {q.question_type === 'MSQ' && <span style={{ color: '#0284c7', marginLeft: '8px', fontWeight: '600' }}>({o.option_score} Pts)</span>}
                              </li>
                            ))}
                          </ul>
                        )}

                        {q.explanation && (
                          <div style={{ padding: '12px', backgroundColor: '#ffffff', borderRadius: '6px', borderLeft: '3px solid #0284c7', borderTop: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' }}>
                            <span style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#0284c7', textTransform: 'uppercase', marginBottom: '4px' }}>Solution Evaluation Logic:</span>
                            <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: '1.4' }}>{q.explanation}</p>
                          </div>
                        )}
                        <button onClick={() => handleDeleteQuestion(q.question_id)} style={{ alignSelf: 'flex-start', padding: '4px 12px', background: '#ef4444', border: 'none', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: '700', marginTop: '4px' }}>Delete Question</button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {currentCenterView === 'form' && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '24px', borderRadius: '10px' }}>
          <h3 style={{ color: '#0f172a', margin: '0 0 16px 0', fontSize: '16px', fontWeight: '800' }}>Question Design Terminal</h3>
          <form onSubmit={handleSaveQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>CATEGORY</label>
              <select value={formData.category_id} onChange={(e) => setFormData({...formData, category_id: e.target.value})} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none' }}>
                <option value="">-- Select Topic Category --</option>
                {topics.map(t => <option key={t.topic_id} value={t.topic_name}>{t.topic_name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>QUESTION TEXT</label>
              <textarea rows="3" value={formData.question_text} onChange={(e) => setFormData({...formData, question_text: e.target.value})} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', resize: 'vertical' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>QUESTION TYPE</label>
                <select value={formData.question_type} onChange={(e) => setFormData({...formData, question_type: e.target.value})} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none' }}>
                  <option value="MCQ">Multiple Choice Question (MCQ)</option>
                  <option value="MSQ">Multiple Select Question (MSQ)</option>
                  <option value="FITB">Fill In The Blanks (FITB)</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>TOTAL POINTS</label>
                <input type="number" min="1" value={formData.points} onChange={(e) => setFormData({...formData, points: e.target.value})} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700', textTransform: 'uppercase' }}>Difficulty Level</label>
              <select value={formData.difficulty_level} onChange={(e) => setFormData({...formData, difficulty_level: e.target.value})} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none' }}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div style={{ backgroundColor: '#f1f5f9', padding: '14px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
              {formData.question_type === 'FITB' ? (
                <div>
                  <div style={{ marginBottom: '12px', padding: '12px', backgroundColor: 'rgba(2, 132, 199, 0.04)', border: '1px dashed #0284c7', borderRadius: '6px' }}>
                    <span style={{ display: 'block', fontSize: '12px', color: '#0284c7', fontWeight: '700', marginBottom: '2px' }}>💡 Positioning Instructions:</span>
                    <span style={{ fontSize: '12px', color: '#475569', lineHeight: '1.4' }}>
                      Insert the unique marker string <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>[blank]</strong> inside your question text prompt field above exactly where you want the candidate's input block line to embed.
                    </span>
                  </div>
                  <label style={{ display: 'block', color: '#0284c7', fontSize: '11px', marginBottom: '6px', fontWeight: '700' }}>BLANK SOLUTION MATCH</label>
                  <input type="text" placeholder="Type exact targeted textbook solution key text string..." value={formData.fitb_answer} onChange={(e) => setFormData({...formData, fitb_answer: e.target.value})} required style={{ width: '100%', padding: '10px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none' }} />
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ color: '#0284c7', fontSize: '12px', fontWeight: '700' }}>Add question Options</span>
                    <button type="button" onClick={() => setOptions([...options, { option_text: '', is_correct: false, option_score: 0 }])} style={{ padding: '4px 10px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: '700' }}>+ Add Choice Option</button>
                  </div>
                  
                  {options.map((opt, index) => (
                    <div key={index} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                      <input type={formData.question_type === 'MCQ' ? "radio" : "checkbox"} name="q_opt_radio_grp" checked={opt.is_correct} onChange={(e) => handleOptionChange(index, 'is_correct', e.target.checked)} style={{ cursor: 'pointer', width: '16px', height: '16px' }} />
                      <input type="text" placeholder="Option label" value={opt.option_text} onChange={(e) => handleOptionChange(index, 'option_text', e.target.value)} required style={{ flex: 1, padding: '8px 12px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '4px', fontSize: '13px', outline: 'none' }} />
                      
                      {formData.question_type === 'MSQ' && (
                        <input 
                          type="number" 
                          step="0.01" 
                          placeholder="Pts"
                          value={opt.option_score} 
                          onChange={(e) => handleOptionChange(index, 'option_score', e.target.value)} 
                          style={{ width: '75px', padding: '8px 4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center', fontWeight: '700', fontSize: '13px' }} 
                        />
                      )}
                      
                      {options.length > 2 && (
                        <button type="button" onClick={() => setOptions(options.filter((_, idx) => idx !== index))} style={{ padding: '8px', backgroundColor: '#ef4444', border: 'none', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>✕</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700', textTransform: 'uppercase' }}>Solution Explanation (Optional)</label>
              <textarea rows="2" placeholder="Provide context formulas or solution" value={formData.explanation} onChange={(e) => setFormData({...formData, explanation: e.target.value})} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', fontSize: '13px', outline: 'none', resize: 'none', boxSizing: 'border-box' }} />
            </div>
            
            <button type="submit" style={{ padding: '12px', backgroundColor: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '800', cursor: 'pointer', fontSize: '14px', marginTop: '4px' }}>Save Question to Database</button>
          </form>
        </div>
      )}

      {currentCenterView === 'questions' && showQuestionsActive && totalTopicsRecords > topicsLimit && (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '16px' }}>
          <button 
            disabled={topicsPage === 1} 
            onClick={() => setTopicsPage(prev => Math.max(1, prev - 1))}
            style={{ padding: '6px 12px', backgroundColor: topicsPage === 1 ? '#cbd5e1' : '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: topicsPage === 1 ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: '600' }}
          >
            Previous Page
          </button>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>
            Page {topicsPage} of {Math.ceil(totalTopicsRecords / topicsLimit)}
          </span>
          <button 
            disabled={topicsPage >= Math.ceil(totalTopicsRecords / topicsLimit)} 
            onClick={() => setTopicsPage(prev => prev + 1)}
            style={{ padding: '6px 12px', backgroundColor: topicsPage >= Math.ceil(totalTopicsRecords / topicsLimit) ? '#cbd5e1' : '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: topicsPage >= Math.ceil(totalTopicsRecords / topicsLimit) ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: '600' }}
          >
            Next Page
          </button>
        </div>
      )}
    </>
  );
}