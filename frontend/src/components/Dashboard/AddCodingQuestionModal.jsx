import React, { useState } from 'react';
import axios from 'axios';

export default function AddCodingQuestionModal({ isOpen, onClose, API_BASE_URL, onQuestionAdded }) {
  if (!isOpen) return null;

  const [problemTitle, setProblemTitle] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [difficultyLevel, setDifficultyLevel] = useState('Easy');
  const [points, setPoints] = useState(5);
  const [expectedFunc, setExpectedFunc] = useState('');
  const [timeLimitSec, setTimeLimitSec] = useState(5);
  const [explanation, setExplanation] = useState('');
  const [testCases, setTestCases] = useState([{ input_data: '', expected_output: '' }]);

  const handleTestCaseChange = (index, field, value) => {
    const updated = [...testCases];
    updated[index][field] = value;
    setTestCases(updated);
  };

  const handleSaveCodingQuestion = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API_BASE_URL}/questions/coding`, {
        question_text: questionText,
        difficulty_level: difficultyLevel,
        explanation: explanation,
        points: Number(points),
        problem_title: problemTitle,
        starter_code: 'def solution():\n    # Write your code here\n    pass',
        expected_func: expectedFunc,
        time_limit_sec: Number(timeLimitSec),
        test_cases: testCases
      });

      if (response.data.success) {
        alert("Coding question completely configured and committed successfully!");
        if (onQuestionAdded) onQuestionAdded();
        
        setProblemTitle('');
        setQuestionText('');
        setExpectedFunc('');
        setExplanation('');
        setTestCases([{ input_data: '', expected_output: '' }]);
        onClose();
      }
    } catch (err) {
      alert(err.response?.data?.error || "Direct write verification aborted.");
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '28px', borderRadius: '12px', width: '650px', maxWidth: '95%', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)', position: 'relative', fontFamily: 'sans-serif', color: '#0f172a' }}>
        
        <button type="button" onClick={onClose} style={{ position: 'absolute', top: '20px', right: '20px', background: 'transparent', border: 'none', color: '#64748b', fontSize: '20px', fontWeight: 'bold', cursor: 'pointer', padding: '4px', lineHeight: '1' }}>✕</button>

        <h3 style={{ color: '#0f172a', margin: '0 0 20px 0', fontSize: '18px', fontWeight: '800' }}>Coding Question Terminal</h3>
        
        <form onSubmit={handleSaveCodingQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* 🚀 TOPIC DROPDOWN INPUT DROPPED COMPLETELY */}
          
          <div>
            <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>PROBLEM TITLE</label>
            <input type="text" placeholder="e.g. Matrix Rotation" value={problemTitle} onChange={(e) => setProblemTitle(e.target.value)} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box', fontSize: '13px' }} />
          </div>

          <div>
            <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>PROBLEM DESCRIPTION STATEMENT</label>
            <textarea rows="4" placeholder="Describe problem variables and target performance specifications..." value={questionText} onChange={(e) => setQuestionText(e.target.value)} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', resize: 'vertical', fontSize: '13px' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>EXPECTED FUNCTION NAME</label>
              <input type="text" placeholder="e.g. rotate_matrix" value={expectedFunc} onChange={(e) => setExpectedFunc(e.target.value)} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box', fontSize: '13px' }} />
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>TOTAL QUESTION POINTS</label>
              <input type="number" min="1" value={points} onChange={(e) => setPoints(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none', fontSize: '13px' }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>DIFFICULTY COMPLEXITY</label>
              <select value={difficultyLevel} onChange={(e) => setDifficultyLevel(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px' }}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>MAX TIMEOUT ALLOWANCE (SEC)</label>
              <input type="number" min="1" max="30" value={timeLimitSec} onChange={(e) => setTimeLimitSec(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none', fontSize: '13px' }} />
            </div>
          </div>

          <div style={{ backgroundColor: '#f1f5f9', padding: '14px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ color: '#0284c7', fontSize: '12px', fontWeight: '700' }}>Hidden Sandbox Test Cases</span>
              <button type="button" onClick={() => setTestCases([...testCases, { input_data: '', expected_output: '' }])} style={{ padding: '4px 10px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: '700' }}>+ Add Row Matrix</button>
            </div>
            {testCases.map((tc, index) => (
              <div key={index} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                <input type="text" placeholder="Input Parameters (e.g. [1, 2], 5)" value={tc.input_data} onChange={(e) => handleTestCaseChange(index, 'input_data', e.target.value)} required style={{ flex: 1, padding: '8px 12px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '4px', fontSize: '13px', outline: 'none', fontFamily: 'monospace' }} />
                <input type="text" placeholder="Expected Output (e.g. 15)" value={tc.expected_output} onChange={(e) => handleTestCaseChange(index, 'expected_output', e.target.value)} required style={{ flex: 1, padding: '8px 12px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '4px', fontSize: '13px', outline: 'none', fontFamily: 'monospace' }} />
                {testCases.length > 1 && (
                  <button type="button" onClick={() => setTestCases(testCases.filter((_, idx) => idx !== index))} style={{ padding: '8px', backgroundColor: '#ef4444', border: 'none', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>✕</button>
                )}
              </div>
            ))}
          </div>
          
          <div>
            <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>SOLUTION CONTEXT EXPLANATION (OPTIONAL)</label>
            <textarea rows="2" placeholder="Provide helpful verification rules..." value={explanation} onChange={(e) => setExplanation(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', fontSize: '13px', outline: 'none', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          
          <button type="submit" style={{ padding: '12px', backgroundColor: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '800', cursor: 'pointer', fontSize: '14px', marginTop: '4px' }}>Save Coding Problem to Database</button>
        </form>
      </div>
    </div>
  );
}