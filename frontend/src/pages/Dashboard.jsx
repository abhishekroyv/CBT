import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../components/Sidebar';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import ExcelQuestionUpload from '../components/Dashboard/UploadExcel';

import QuestionBankTab from '../components/Dashboard/QuestionBankTab';
import ExamSuiteTab from '../components/Dashboard/ExamSuiteTab';
import RoleTemplatesTab from '../components/Dashboard/RoleTemplatesTab';

import AddCodingQuestionModal from '../components/Dashboard/AddCodingQuestionModal';


export default function Dashboard({ API_BASE_URL, currentUser, onLogout }) {
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const questionTypeMenuRef = useRef(null);

  // --- CORE SYSTEM DATA DIRECTORIES ---
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [newTopicName, setNewTopicName] = useState('');

  // --- ONBOARDING & ACCOUNT PROVISIONING MATRIX ---
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [generatedLinkDisplay, setGeneratedLinkDisplay] = useState('');
  const [inviteRoleInput, setInviteRoleInput] = useState(currentUser?.role === 'editor' ? 'recruiter' : 'admin');

  // --- RECRUITER MULTI-CANDIDATE TRUE DROPDOWN STORAGE ---
  const [allCandidates, setAllCandidates] = useState([]);
  const [candidateSearchInput, setCandidateSearchInput] = useState('');
  const [selectedCandidates, setSelectedCandidates] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // --- SHAREABLE ASSESSMENT LINK GENERATION STORAGE ---
  const [generatedExamLink, setGeneratedExamLink] = useState('');

  // --- FILTER VECTOR HOOKS & COMPONENT TOGGLES ---
  const [filterTopic, setFilterTopic] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [showQuestionsActive, setShowQuestionsActive] = useState(true);
  const [currentCenterView, setCurrentCenterView] = useState('questions');
  const [expandedQuestions, setExpandedQuestions] = useState({});

  // View Switcher state
  const [activeTab, setActiveTab] = useState('questions');

  // --- COMPONENT MATRIX STATES: UNIFIED MULTI-INPUT SINGLE FORM ---
  const [examTitle, setExamTitle] = useState('');
  const [examDuration, setExamDuration] = useState(60);
  const [enableNegativeMarking, setEnableNegativeMarking] = useState(false);
  const [startWindow, setStartWindow] = useState('');
  const [endWindow, setEndWindow] = useState('');

  // --- RENDERING PARAMS & MEMORY BUFFERS ---
  const [activeSchedules, setActiveSchedules] = useState([]);
  const [studentSubmissions, setStudentSubmissions] = useState([]);
  const [examBlueprint, setExamBlueprint] = useState({});

  // Sidebar controls
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isDeploying, setIsDeploying] = useState(false);

  // --- POPUP MODAL STATE CONTROLS ---
  const [isAddQuestionModalOpen, setIsAddQuestionModalOpen] = useState(false); // Handles Standard Questions
  const [isCodingModalOpen, setIsCodingModalOpen] = useState(false);          // Handles Coding Questions
  const [showTypeSelectionDropdown, setShowTypeSelectionDropdown] = useState(false); // Sidebar dynamic popover state

  // --- CENTRALIZED ON-SCREEN TOAST & CONFIRMATION STATES ---
  const [onScreenAlert, setOnScreenAlert] = useState({ show: false, message: '', type: 'success' });
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const triggerPopup = (message, type = 'success') => {
    setOnScreenAlert({ show: true, message, type });
    setTimeout(() => setOnScreenAlert({ show: false, message: '', type: 'success' }), 4000);
  };

  // --- JOB ROLE BLUEPRINT MATRIX STATE CONTROLS ---
  const [jobRoles, setJobRoles] = useState([]);
  const [selectedRoleTemplate, setSelectedRoleTemplate] = useState('');
  const [templateUpdateStatus, setTemplateUpdateStatus] = useState('');
  const [newRoleName, setNewRoleName] = useState('');

  // --- BASE ENTITY STRUCTURAL INSTANTIATION BLOCKS ---
  const [formData, setFormData] = useState({
    category_id: '',
    question_text: '',
    question_type: 'MCQ',
    difficulty_level: 'Easy',
    explanation: '',
    points: 1,
    fitb_answer: ''
  });

  const [options, setOptions] = useState([
    { option_text: '', is_correct: false, option_score: 0 },
    { option_text: '', is_correct: false, option_score: 0 }
  ]);

  const [topicsPage, setTopicsPage] = useState(1);
  const [topicsLimit] = useState(20);
  const [totalTopicsRecords, setTotalTopicsRecords] = useState(0);

  const isRecruiter = currentUser?.role === 'recruiter';

  useEffect(() => {
    if (!currentUser || !['admin', 'editor', 'recruiter'].includes(currentUser.role)) {
      navigate('/');
    }
  }, [currentUser, navigate]);

  useEffect(() => {
    if (currentUser) {
      setInviteRoleInput(currentUser.role === 'editor' ? 'recruiter' : 'admin');
    }
  }, [currentUser]);

  const fetchAllCandidatesPool = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/candidates/roster`);
      if (res.data && res.data.success && Array.isArray(res.data.candidates)) {
        setAllCandidates(res.data.candidates);
      }
    } catch (err) {
      console.error("[-] Failed initializing system candidates roster pool:", err);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (questionTypeMenuRef.current && !questionTypeMenuRef.current.contains(event.target)) {
        setShowTypeSelectionDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchTopics = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/topics`, {
        params: { page: topicsPage, limit: topicsLimit }
      });
      let topicsDataArray = [];
      if (res.data && res.data.success && res.data.data) {
        topicsDataArray = res.data.data.topics || res.data.data || [];
        setTotalTopicsRecords(res.data.data.pagination?.total_records || 0);
      } else if (Array.isArray(res.data)) {
        topicsDataArray = res.data;
        setTotalTopicsRecords(res.data.length);
      }
      setTopics(topicsDataArray);
      setExamBlueprint(prevBlueprint => {
        const nextBlueprint = {};
        topicsDataArray.forEach(t => {
          nextBlueprint[t.topic_id] = prevBlueprint[t.topic_id] || { easy: 0, medium: 0, hard: 0 };
        });
        nextBlueprint["CODING"] = prevBlueprint["CODING"] || { easy: 0, medium: 0, hard: 0 };
        return nextBlueprint;
      });
    } catch (err) {
      console.error("[-] Topic directory mapping failed:", err);
    }
  };

  const fetchJobRoleTemplates = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/job-roles`);
      setJobRoles(res.data);
    } catch (err) {
      console.error("[-] Failed loading role templates master record:", err);
    }
  };

  const handleTemplateSelectionChange = async (roleId) => {
    setSelectedRoleTemplate(roleId);
    setTemplateUpdateStatus('');
    if (!roleId) {
      const resetMap = {};
      topics.forEach(t => { resetMap[t.topic_id] = { easy: 0, medium: 0, hard: 0 }; });
      resetMap["CODING"] = { easy: 0, medium: 0, hard: 0 };
      setExamBlueprint(resetMap);
      return;
    }
    try {
      const res = await axios.get(`${API_BASE_URL}/job-roles/${roleId}/blueprint`);
      const serverTemplate = res.data;
      const populatedBlueprint = {};
      topics.forEach(t => {
        populatedBlueprint[t.topic_id] = {
          easy: serverTemplate[t.topic_id]?.easy || 0,
          medium: serverTemplate[t.topic_id]?.medium || 0,
          hard: serverTemplate[t.topic_id]?.hard || 0,
        };
      });
      populatedBlueprint["CODING"] = {
        easy: serverTemplate["CODING"]?.easy || 0,
        medium: serverTemplate["CODING"]?.medium || 0,
        hard: serverTemplate["CODING"]?.hard || 0,
      };
      setExamBlueprint(populatedBlueprint);
    } catch (err) {
      console.error("[-] Failed to align role matrix distribution template:", err);
    }
  };

  const handleSaveModifiedTemplateDefaults = async () => {
    if (!selectedRoleTemplate) return;
    setTemplateUpdateStatus('Saving modifications...');
    try {
      const blueprintPayload = Object.keys(examBlueprint)
        .filter(tid => tid !== "CODING")
        .map(tid => ({
          topic_id: parseInt(tid, 10),
          easy: parseInt(examBlueprint[tid].easy || 0, 10),
          medium: parseInt(examBlueprint[tid].medium || 0, 10),
          hard: parseInt(examBlueprint[tid].hard || 0, 10)
        }));

      const codingPayload = examBlueprint["CODING"] || { easy: 0, medium: 0, hard: 0 };

      await axios.post(`${API_BASE_URL}/job-roles/save-blueprint`, {
        role_id: parseInt(selectedRoleTemplate, 10),
        blueprints: blueprintPayload,
        coding_blueprints: {
          easy: parseInt(codingPayload.easy || 0, 10),
          medium: parseInt(codingPayload.medium || 0, 10),
          hard: parseInt(codingPayload.hard || 0, 10)
        }
      });
      triggerPopup("new job role changes successfully saved");
      setTemplateUpdateStatus('');
    } catch (err) {
      triggerPopup("Failed to update preset template maps.", "error");
    }
  };

  const handleCreateNewRoleTemplate = async (e) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    try {
      await axios.post(`${API_BASE_URL}/job-roles`, { role_name: newRoleName.trim() });
      setNewRoleName('');
      triggerPopup("new job role changes successfully saved");
      await fetchJobRoleTemplates();
    } catch (err) {
      triggerPopup(err.response?.data?.error || 'Failed to create job template row.', 'error');
    }
  };

  const fetchQuestions = async () => {
    try {
      const params = {};
      if (filterTopic) params.topic_name = filterTopic;
      if (filterDifficulty) params.difficulty = filterDifficulty;
      const res = await axios.get(`${API_BASE_URL}/questions`, { params });
      if (res.data && res.data.success && Array.isArray(res.data.data)) {
        setQuestions(res.data.data);
      } else if (Array.isArray(res.data)) {
        setQuestions(res.data);
      }
    } catch (err) {
      console.error("[-] Question channel connection tracking dropped:", err);
    }
  };

  const fetchLiveCampusSchedules = async () => {
    try {
      const schedulesRes = await axios.get(`${API_BASE_URL}/exams/schedules`);
      let structuralSchedules = [];
      if (schedulesRes.data && schedulesRes.data.success && schedulesRes.data.data) {
        structuralSchedules = schedulesRes.data.data.schedules || [];
      } else if (schedulesRes.data && Array.isArray(schedulesRes.data.data)) {
        structuralSchedules = schedulesRes.data.data;
      } else if (Array.isArray(schedulesRes.data)) {
        structuralSchedules = schedulesRes.data;
      }
      if (structuralSchedules.length > 0) {
        const limitedSchedules = [...structuralSchedules].slice(0, 5);
        setActiveSchedules(limitedSchedules);
      } else {
        setActiveSchedules([]);
      }
    } catch (err) {
      console.error("[-] Failed compiling active campus maps:", err);
    }
  };

  const fetchGradingSubmissions = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/exams/submissions`);
      if (res.data && res.data.success && Array.isArray(res.data.data)) {
        setStudentSubmissions(res.data.data);
      } else if (Array.isArray(res.data)) {
        setStudentSubmissions(res.data);
      }
    } catch (err) {
      console.error("[-] Sync grading ledger data dropped:", err);
    }
  };

  useEffect(() => {
    if (currentUser && ['admin', 'editor', 'recruiter'].includes(currentUser.role)) {
      fetchTopics();
      fetchQuestions();
      fetchLiveCampusSchedules();
      fetchGradingSubmissions();
      fetchJobRoleTemplates();
      fetchAllCandidatesPool();
    }
  }, [filterTopic, filterDifficulty, activeTab, topicsPage]);

  const handleAddTopic = async (e) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (!newTopicName.trim()) return;
    try {
      await axios.post(`${API_BASE_URL}/topics`, { topic_name: newTopicName });
      setNewTopicName('');
      triggerPopup("added successfully to the database");
      fetchTopics();
    } catch (err) {
      triggerPopup(err.response?.data?.error || "Topic allocation failed.", "error");
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      await axios.delete(`${API_BASE_URL}/questions/${id}`);
      triggerPopup("Question wiped from database registry successfully.");
      fetchQuestions();
    } catch (err) {
      console.error("[-] Delete transmission request failure:", err);
    }
  };

  const handleOptionChange = (index, field, value) => {
  setOptions((prev) =>
    prev.map((opt, idx) => {
      if (field === 'is_correct' && formData.question_type === 'MCQ') {
        return { ...opt, is_correct: idx === index };
      }
      return idx === index ? { ...opt, [field]: value } : opt;
    })
  );
};

const handleSaveQuestion = async (e) => {
    e.preventDefault();
    const targetPoints = Number(formData.points);
    if (formData.question_type === 'MSQ') {
      const totalDistributedScore = options.reduce((sum, opt) => sum + Number(opt.option_score || 0), 0);
      if (Math.abs(totalDistributedScore - targetPoints) > 0.01) {
        triggerPopup(`Validation Error: Point weights must sum to ${targetPoints} Pts.`, "error");
        return;
      }
    }
    try {
      const base = (API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
      const apiBase = base.endsWith('/api') ? base : `${base}/api`;

      await axios.post(`${apiBase}/questions`, {
        topic_name: formData.category_id,
        question_text: formData.question_text,
        question_type: formData.question_type,
        difficulty_level: formData.difficulty_level,
        explanation: formData.explanation,
        points: targetPoints,
        options: formData.question_type !== 'FITB' ? options : [],
        fitb_answer: formData.question_type === 'FITB' ? formData.fitb_answer : ''
      });

      triggerPopup("added successfully to the database");
      setFormData({ category_id: '', question_text: '', question_type: 'MCQ', difficulty_level: 'Easy', explanation: '', points: 1, fitb_answer: '' });
      setOptions([{ option_text: '', is_correct: false, option_score: 0 }, { option_text: '', is_correct: false, option_score: 0 }]);
      setIsAddQuestionModalOpen(false);
      fetchQuestions();
    } catch (err) {
  console.error('Save question failed:', {
    status: err.response?.status,
    data: err.response?.data,
    message: err.message,
  });
  const backendMsg =
    err.response?.data?.error ||
    err.response?.data?.message ||
    err.message;
  triggerPopup(`Direct write verification aborted: ${backendMsg}`, "error");
}

  };

  const handleBlueprintCountChange = (topicId, levelField, numericValue) => {
    const parsedValue = Math.max(0, parseInt(numericValue, 10) || 0);
    setExamBlueprint(prev => ({
      ...prev,
      [topicId]: { ...prev[topicId], [levelField]: parsedValue }
    }));
  };

  const handleInviteGeneration = async (e) => {
    e.preventDefault();
    setGeneratedLinkDisplay('');
    try {
      const res = await axios.post(`${API_BASE_URL}/invite`, {
        email: inviteEmailInput,
        target_role: inviteRoleInput,
        admin_id: currentUser.id
      });
      setGeneratedLinkDisplay(res.data.invite_url);
      setInviteEmailInput('');
      triggerPopup("token generated");
    } catch (err) {
      triggerPopup(err.response?.data?.error || "Link configuration matrix failure.", "error");
    }
  };

  const handleToggleCandidateToken = (candidateObj) => {
    if (selectedCandidates.some(c => c.id === candidateObj.id)) {
      setSelectedCandidates(selectedCandidates.filter(c => c.id !== candidateObj.id));
    } else {
      setSelectedCandidates([...selectedCandidates, candidateObj]);
    }
    setCandidateSearchInput('');
  };

  const removeCandidateFromSelection = (candidateId) => {
    setSelectedCandidates(selectedCandidates.filter(c => c.id !== candidateId));
  };

  const handleDeployUnifiedLiveExam = async (e) => {
    e.preventDefault();
    if (isDeploying) return;

    if (!startWindow || !endWindow) {
      triggerPopup("Validation Error: Timestamps are mandatory.", "error");
      return;
    }

    const flatBlueprintsPayload = Object.keys(examBlueprint)
      .filter(id => id !== "CODING")
      .map(id => ({
        topic_id: parseInt(id, 10),
        easy: examBlueprint[id].easy,
        medium: examBlueprint[id].medium,
        hard: examBlueprint[id].hard
      }));

    const codingBlueprintPayload = examBlueprint["CODING"] || { easy: 0, medium: 0, hard: 0 };

    try {
      setIsDeploying(true);
      setGeneratedExamLink('');

      const response = await axios.post(`${API_BASE_URL}/exams`, {
        title: examTitle,
        duration_minutes: Number(examDuration),
        enable_negative_marking: enableNegativeMarking,
        negative_score: enableNegativeMarking ? 1.00 : 0.00,
        start_window: startWindow,
        end_window: endWindow,
        topic_blueprints: flatBlueprintsPayload,
        coding_blueprints: {
          easy: parseInt(codingBlueprintPayload.easy || 0, 10),
          medium: parseInt(codingBlueprintPayload.medium || 0, 10),
          hard: parseInt(codingBlueprintPayload.hard || 0, 10)
        },
        candidate_ids: selectedCandidates.map(c => c.id)
      });

      const responseBody = response.data;
      triggerPopup("exam deployed for selected candidates");

      if (responseBody && responseBody.success) {
        if (responseBody.data && responseBody.data.shareable_url) {
          setGeneratedExamLink(responseBody.data.shareable_url);
        }
      } else {
        if (responseBody.exam_share_url) setGeneratedExamLink(responseBody.exam_share_url);
      }

      setExamTitle('');
      setExamDuration(60);
      setEnableNegativeMarking(false);
      setStartWindow('');
      setEndWindow('');
      setSelectedRoleTemplate('');
      setSelectedCandidates([]);
      setCandidateSearchInput('');

      const resetMap = {};
      topics.forEach(t => { resetMap[t.topic_id] = { easy: 0, medium: 0, hard: 0 }; });
      resetMap["CODING"] = { easy: 0, medium: 0, hard: 0 };
      setExamBlueprint(resetMap);
      fetchLiveCampusSchedules();
    } catch (err) {
      triggerPopup(err.response?.data?.error || "Live deployment sequence aborted.", "error");
    } finally {
      setIsDeploying(false);
    }
  };

  const filteredCandidatesDropdown = [...allCandidates]
    .sort((a, b) => Number(a.id || 0) - Number(b.id || 0))
    .filter(cand => {
      const cleanFilterStr = candidateSearchInput.toLowerCase().trim();
      if (!cleanFilterStr) return true;
      return (
        String(cand.full_name).toLowerCase().includes(cleanFilterStr) ||
        String(cand.id).includes(cand.id)
      );
    });

  const topicBreakdown = topics.map((t) => {
  const targetName = String(t.topic_name ?? '').trim().toLowerCase();
  const targetId = String(t.topic_id ?? '').trim().toLowerCase();

  const count = Array.isArray(questions)
    ? questions.filter((q) => {
        const qTopic = String(q.topic_name ?? q.category_id ?? '').trim().toLowerCase();
        return qTopic !== '' && (qTopic === targetName || (targetId !== '' && qTopic === targetId));
      }).length
    : 0;

  return {
    id: t.topic_id ?? t.topic_name,
    name: t.topic_name,
    count,
  };
});


  const badgeColor = (level) =>
    level === 'Easy' ? { bg: 'rgba(46, 204, 113, 0.15)', text: '#27ae60' } :
      level === 'Medium' ? { bg: 'rgba(241, 196, 15, 0.15)', text: '#d35400' } :
        { bg: 'rgba(231, 76, 60, 0.15)', text: '#c0392b' };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: '#f1f5f9', color: '#1e293b', fontFamily: 'sans-serif', boxSizing: 'border-box', overflow: 'hidden' }}>

      <div style={{ position: 'relative' }} ref={questionTypeMenuRef}>
        <Sidebar
          currentUser={currentUser}
          onLogout={() => setLogoutConfirmOpen(true)}
          newTopicName={newTopicName}
          setNewTopicName={setNewTopicName}
          onAddTopic={handleAddTopic}
          topics={topics}
          isSidebarVisible={isSidebarVisible}
          setIsSidebarVisible={setIsSidebarVisible}
          onShowQuestions={() => {
            setActiveTab('questions');
            setShowQuestionsActive(true);
            setCurrentCenterView('questions');
          }}
          onOpenAddQuestionForm={() => {
            setShowTypeSelectionDropdown(!showTypeSelectionDropdown);
          }}
        />


        {showTypeSelectionDropdown && (
          <div style={{ position: 'absolute', left: '260px', top: '210px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', padding: '6px', zIndex: 10000, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '200px' }}>
            <button
              onClick={() => { setIsAddQuestionModalOpen(true); setShowTypeSelectionDropdown(false); }}
              style={{ width: '100%', padding: '10px 12px', textAlign: 'left', background: 'transparent', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', color: '#334155', fontWeight: 'normal' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              Standard Question (MCQ/MSQ/FITB)
            </button>
            
          <ExcelQuestionUpload
              API_BASE_URL={API_BASE_URL}
              onUploaded={() => {
               
              }}
            />

           

          

            <button
              onClick={() => { setIsCodingModalOpen(true); setShowTypeSelectionDropdown(false); }}
              style={{ width: '100%', padding: '10px 12px', textAlign: 'left', background: 'transparent', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', color: '#334155', fontWeight: 'normal' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              Coding Question
            </button>
          </div>
        )}
      </div>

      {!isSidebarVisible && (
        <div style={{ padding: '24px 0 24px 24px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'flex-start' }}>
          <button onClick={() => setIsSidebarVisible(true)} title="Show Menu" style={{ width: '36px', height: '36px', minWidth: '36px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>➔</button>
        </div>
      )}

      <main style={{ flex: 1, backgroundColor: '#f8fafc', padding: '24px', overflowY: 'auto', height: '100%', boxSizing: 'border-box', borderRight: isRecruiter ? 'none' : '1px solid #cbd5e1' }}>

        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #cbd5e1', marginBottom: '24px', paddingBottom: '10px' }}>
          <button type="button" onClick={() => setActiveTab('questions')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'questions' ? '#0284c7' : 'transparent', color: activeTab === 'questions' ? '#fff' : '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>Question Bank Manager</button>
          <button type="button" onClick={() => setActiveTab('exams')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'exams' ? '#0284c7' : 'transparent', color: activeTab === 'exams' ? '#fff' : '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>Exam Configuration Suite</button>

          {!isRecruiter && (
            <button type="button" onClick={() => setActiveTab('templates')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'templates' ? '#0284c7' : 'transparent', color: activeTab === 'templates' ? '#fff' : '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>Role Template Settings</button>
          )}

          <button type="button" onClick={() => setActiveTab('analytics')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'analytics' ? '#0284c7' : 'transparent', color: activeTab === 'analytics' ? '#fff' : '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>Performance Analytics</button>

          {isRecruiter && (
            <button type="button" onClick={() => setActiveTab('schedules')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'schedules' ? '#0284c7' : 'transparent', color: activeTab === 'schedules' ? '#fff' : '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>Live Campus Schedules</button>
          )}
        </div>

        {activeTab === 'questions' && (
          <QuestionBankTab
            currentCenterView="questions"
            showQuestionsActive={true}
            questions={questions}
            badgeColor={badgeColor}
            expandedQuestions={expandedQuestions}
            setExpandedQuestions={setExpandedQuestions}
            handleDeleteQuestion={handleDeleteQuestion}
            topicsPage={topicsPage}
            setTopicsPage={setTopicsPage}
            totalTopicsRecords={totalTopicsRecords}
            topicsLimit={topicsLimit}
            filterTopic={filterTopic}
            setFilterTopic={setFilterTopic}
            filterDifficulty={filterDifficulty}
            setFilterDifficulty={setFilterDifficulty}
            topics={topics}
            triggerPopup={triggerPopup}
          />
        )}

        {activeTab === 'exams' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '24px', boxSizing: 'border-box' }}>

              <div ref={dropdownRef} style={{ marginBottom: '24px', position: 'relative' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '11px', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Target candidates</label>

                {selectedCandidates.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px', padding: '8px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                    {selectedCandidates.map(cand => (
                      <div key={cand.id} style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#e0f2fe', border: '1px solid #0284c7', padding: '3px 8px', borderRadius: '16px', fontSize: '11px', fontWeight: '600', color: '#0369a1' }}>
                        <span>[ID: {cand.id}] {cand.full_name}</span>
                        <button type="button" onClick={() => removeCandidateFromSelection(cand.id)} style={{ border: 'none', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  placeholder="select candidate"
                  value={candidateSearchInput}
                  onFocus={() => setIsDropdownOpen(true)}
                  onClick={() => setIsDropdownOpen(true)}
                  onChange={(e) => setCandidateSearchInput(e.target.value)}
                  style={{ width: '100%', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box', backgroundColor: '#ffffff', outline: 'none' }}
                />

                {isDropdownOpen && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '4px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 120, maxHeight: '220px', overflowY: 'auto' }}>
                    {filteredCandidatesDropdown.length === 0 ? (
                      <div style={{ padding: '12px 16px', fontSize: '13px', color: '#64748b', fontStyle: 'italic', textAlign: 'center' }}>No candidates match search metrics.</div>
                    ) : (
                      filteredCandidatesDropdown.map(cand => {
                        const isAttached = selectedCandidates.some(c => c.id === cand.id);
                        return (
                          <div
                            key={cand.id}
                            onClick={() => handleToggleCandidateToken(cand)}
                            style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', backgroundColor: isAttached ? '#f0fdf4' : 'transparent', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = isAttached ? '#f0fdf4' : 'transparent'}
                          >
                            <div style={{ fontWeight: '600', color: '#0f172a', fontSize: '13px' }}>
                              [ID: {cand.id}] {cand.full_name}
                            </div>
                            {isAttached && <span style={{ color: '#16a34a', fontSize: '11px', fontWeight: '700' }}>✓ Attached</span>}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <ExamSuiteTab
                handleDeployUnifiedLiveExam={handleDeployUnifiedLiveExam}
                selectedRoleTemplate={selectedRoleTemplate}
                handleTemplateSelectionChange={handleTemplateSelectionChange}
                jobRoles={jobRoles}
                examTitle={examTitle}
                setExamTitle={setExamTitle}
                startWindow={startWindow}
                setStartWindow={setStartWindow}
                endWindow={endWindow}
                setEndWindow={setEndWindow}
                examDuration={examDuration}
                setExamDuration={setExamDuration}
                enableNegativeMarking={enableNegativeMarking}
                setEnableNegativeMarking={setEnableNegativeMarking}
                topics={topics}
                examBlueprint={examBlueprint}
                handleBlueprintCountChange={handleBlueprintCountChange}
                isDeploying={isDeploying}
                generatedExamLink={generatedExamLink}
                activeSchedules={activeSchedules}
                isRecruiter={isRecruiter}
              />
            </div>
          </div>
        )}

        {!isRecruiter && activeTab === 'templates' && (
          <RoleTemplatesTab
            handleCreateNewRoleTemplate={handleCreateNewRoleTemplate}
            newRoleName={newRoleName}
            setNewRoleName={setNewRoleName}
            selectedRoleTemplate={selectedRoleTemplate}
            handleSaveModifiedTemplateDefaults={handleSaveModifiedTemplateDefaults}
            handleTemplateSelectionChange={handleTemplateSelectionChange}
            jobRoles={jobRoles}
            templateUpdateStatus={templateUpdateStatus}
            topics={topics}
            examBlueprint={examBlueprint}
            handleBlueprintCountChange={handleBlueprintCountChange}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboard
            API_BASE_URL={API_BASE_URL}
            studentSubmissions={studentSubmissions}
          />
        )}

        {isRecruiter && activeTab === 'schedules' && (
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '24px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', color: '#0f172a' }}>Live Campus Evaluation Timelines</h3>
            {activeSchedules.length === 0 ? (
              <p style={{ margin: 0, color: '#64748b', fontSize: '14px', fontStyle: 'italic' }}>No active assessment timelines found.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {activeSchedules.map((slot) => (
                  <div key={slot.schedule_id} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '15px', color: '#1e293b' }}>{slot.exam_title}</h4>
                      <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                        Window: <strong>{new Date(slot.start_window).toLocaleString()}</strong> – <strong>{new Date(slot.end_window).toLocaleString()}</strong>
                      </p>
                    </div>
                    <span style={{
                      padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '700',
                      backgroundColor: slot.status === 'Active' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(2, 132, 199, 0.15)',
                      color: slot.status === 'Active' ? '#16a34a' : '#0284c7'
                    }}>
                      {slot.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {!isRecruiter && (
        <section style={{ width: '320px', minWidth: '320px', backgroundColor: '#ffffff', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', boxSizing: 'border-box', borderLeft: '1px solid #cbd5e1' }}>

          <div style={{ padding: '16px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
            <h4 style={{ margin: '0 0 12px 0', fontSize: '12px', fontWeight: '700', color: '#0284c7', textTransform: 'uppercase' }}>Provision Workspace Access</h4>
            <form onSubmit={handleInviteGeneration} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase', fontWeight: '700' }}>Email Address</label>
                <input type="email" placeholder="Target Email Address..." required value={inviteEmailInput} onChange={(e) => setInviteEmailInput(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase', fontWeight: '700' }}>Authorization Role</label>
                <select value={inviteRoleInput} onChange={(e) => setInviteRoleInput(e.target.value)} style={{ width: '100%', padding: '10px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', fontSize: '13px', outline: 'none', boxSizing: 'border-box', fontWeight: '600', cursor: 'pointer' }}>
                  {currentUser?.role === 'admin' && (
                    <>
                      <option value="admin">Administrator</option>
                      <option value="editor">Editor</option>
                      <option value="recruiter">Recruiter</option>
                    </>
                  )}
                  {currentUser?.role === 'editor' && (
                    <option value="recruiter">Recruiter</option>
                  )}
                </select>
              </div>
              <button type="submit" style={{ padding: '10px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', marginTop: '4px' }}>Generate Invite Link</button>
            </form>
            {generatedLinkDisplay && (
              <div style={{ marginTop: '12px', padding: '10px', backgroundColor: '#ffffff', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                <span style={{ fontSize: '10px', color: '#0284c7', fontWeight: '700', display: 'block', marginBottom: '4px' }}>COPY FORWARDING URL:</span>
                <input type="text" readOnly value={generatedLinkDisplay} onClick={(e) => e.target.select()} style={{ width: '100%', fontSize: '11px', backgroundColor: '#f1f5f9', border: 'none', color: '#115e59', padding: '8px', cursor: 'pointer', borderRadius: '4px', fontFamily: 'monospace' }} />
              </div>
            )}
          </div>

          <div>
            <h4 style={{ margin: '0 0 12px 0', fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: '700', letterSpacing: '0.5px' }}>Master Registry Volume Map</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {topicBreakdown.map(item => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    backgroundColor: item.count > 0 ? 'rgba(2, 132, 199, 0.08)' : '#f1f5f9',
                    borderRadius: '6px',
                    fontSize: '13px',
                    border: item.count > 0 ? '1px solid #0284c7' : '1px solid #e2e8f0',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span style={{ color: item.count > 0 ? '#0369a1' : '#334155', fontWeight: item.count > 0 ? '700' : 'normal' }}>
                    {item.name}
                  </span>
                  <strong style={{ color: item.count > 0 ? '#0284c7' : '#64748b', fontFamily: 'monospace' }}>
                    {item.count} Qs
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* STANDARD QUESTION DESIGN TERMINAL OVERLAY */}
      {isAddQuestionModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '28px', borderRadius: '12px', width: '600px', maxWidth: '90%', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)', position: 'relative' }}>

            <button
              type="button"
              onClick={() => setIsAddQuestionModalOpen(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', background: 'transparent', border: 'none', color: '#2e3c50', fontSize: '20px', fontWeight: 'bold', cursor: 'pointer', padding: '4px', lineHeight: '1' }}
            >
              ✕
            </button>

            <h3 style={{ color: '#0f172a', margin: '0 0 20px 0', fontSize: '18px', fontWeight: '800' }}>Standard Question Design Terminal</h3>

            <form onSubmit={handleSaveQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>CATEGORY</label>
                <select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px' }}>
                  <option value="">-- Select Mapped Topic Category --</option>
                  {topics.map(t => <option key={t.topic_id} value={t.topic_name}>{t.topic_name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>QUESTION TEXT</label>
                <textarea rows="3" value={formData.question_text} onChange={(e) => setFormData({ ...formData, question_text: e.target.value })} required style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', resize: 'vertical', fontSize: '13px' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>QUESTION TYPE</label>
                  <select
  value={formData.question_type}
  onChange={(e) => {
    const nextType = e.target.value;
    setFormData({ ...formData, question_type: nextType });
    setOptions((prev) =>
      prev.map((opt) => ({
        ...opt,
        is_correct: nextType === 'MCQ' ? false : Boolean(opt.is_correct),
      }))
    );
  }}
  style={{
    width: '100%',
    padding: '10px',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#0f172a',
    borderRadius: '6px',
    outline: 'none',
    fontSize: '13px',
  }}
>
  <option value="MCQ">Multiple Choice Question (MCQ)</option>
  <option value="MSQ">Multiple Select Question (MSQ)</option>
  <option value="FITB">Fill In The Blanks (FITB)</option>
</select>

                </div>
                <div>
                  <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700' }}>TOTAL POINTS</label>
                  <input type="number" min="1" value={formData.points} onChange={(e) => setFormData({ ...formData, points: e.target.value })} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none', fontSize: '13px' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: '700', textTransform: 'uppercase' }}>Difficulty Level</label>
                <select value={formData.difficulty_level} onChange={(e) => setFormData({ ...formData, difficulty_level: e.target.value })} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', fontSize: '13px' }}>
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
                    <input type="text" placeholder="Type answer string..." value={formData.fitb_answer} onChange={(e) => setFormData({ ...formData, fitb_answer: e.target.value })} required style={{ width: '100%', padding: '10px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none', fontSize: '13px' }} />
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
                <textarea rows="2" placeholder="Provide context formulas or solution" value={formData.explanation} onChange={(e) => setFormData({ ...formData, explanation: e.target.value })} style={{ width: '100%', padding: '10px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', fontSize: '13px', outline: 'none', resize: 'none', boxSizing: 'border-box' }} />
              </div>

              <button type="submit" style={{ padding: '12px', backgroundColor: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '800', cursor: 'pointer', fontSize: '14px', marginTop: '4px' }}>Save Question to Database</button>
            </form>
          </div>
        </div>
      )}

      {/* DECOUPLED INDEPENDENT CODING MODAL TERMINAL */}
      <AddCodingQuestionModal
        isOpen={isCodingModalOpen}
        onClose={() => setIsCodingModalOpen(false)}
        topics={topics}
        API_BASE_URL={API_BASE_URL}
        onQuestionAdded={() => {
          fetchQuestions();
          triggerPopup("Added successfully to the database");
        }}
      />

      {/* ==================================================================== */}
      {/* 🚀 FIXED: RE-STYLED TOP-CENTER MUTED POPUP NOTIFICATION SCREEN TOAST */}
      {/* ==================================================================== */}
      {onScreenAlert.show && (
        <div style={{
          position: 'fixed',
          top: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: onScreenAlert.type === 'error' ? '#991b1b' : '#4ade80', // Deep muted crimson / forest velvet green
          color: '#f8fafc',
          padding: '12px 28px',
          borderRadius: '30px',
          fontWeight: '600',
          fontSize: '13.5px',
          zIndex: 999999,
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          border: onScreenAlert.type === 'error' ? '1px solid #f87171' : '1px solid #4ade80',
          letterSpacing: '0.2px'
        }}>
          <span style={{ fontSize: '14px' }}>{onScreenAlert.type === 'error' ? '✕' : '✓'}</span>
          <span>{onScreenAlert.message}</span>
        </div>
      )}

      {/* CENTRALIZED LOGOUT CONFIRMATION MODAL OVERLAY */}
      {logoutConfirmOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999998 }}>
          <div style={{ backgroundColor: '#ffffff', padding: '28px', borderRadius: '12px', width: '360px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
            <h3 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '18px', fontWeight: '700' }}>Are you sure you want to logout?</h3>
            <p style={{ color: '#64748b', fontSize: '13.5px', margin: '0 0 24px 0', lineHeight: '1.5' }}></p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => setLogoutConfirmOpen(false)} style={{ flex: 1, padding: '10px 16px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '14px' }}>Cancel</button>
              <button onClick={() => { setLogoutConfirmOpen(false); onLogout(); }} style={{ flex: 1, padding: '10px 16px', backgroundColor: '#ef4444', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '14px' }}>Logout</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}