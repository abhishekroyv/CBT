import React from 'react';

export default function ExamSuiteTab({
  handleDeployUnifiedLiveExam,
  selectedRoleTemplate,
  handleTemplateSelectionChange,
  jobRoles,
  examTitle,
  setExamTitle,
  startWindow,
  setStartWindow,
  endWindow,
  setEndWindow,
  examDuration,
  setExamDuration,
  enableNegativeMarking,
  setEnableNegativeMarking,
  topics = [],
  examBlueprint = {},
  handleBlueprintCountChange,
  isDeploying,
  generatedExamLink,
  activeSchedules,
  isRecruiter
}) {

  // Intercept blueprint distributions to capture 'coding' string signatures
  const onRoleSelectionInterceptor = async (roleId) => {
    handleTemplateSelectionChange(roleId);
  };

  // Safe fallback structures
  const safeTopics = Array.isArray(topics) ? topics : [];
  const safeBlueprint = examBlueprint || {};
  const safeJobRoles = Array.isArray(jobRoles) ? jobRoles : [];
  const safeActiveSchedules = Array.isArray(activeSchedules) ? activeSchedules : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '28px', borderRadius: '12px' }}>
        
        <div style={{ marginBottom: '20px', borderBottom: '1px solid #cbd5e1', paddingBottom: '12px' }}>
          <h3 style={{ color: '#0f172a', margin: '0', fontSize: '16px', fontWeight: 'normal', textTransform: 'uppercase', letterSpacing: '0.3px' }}>DEPLOY NEW EXAM</h3>
        </div>
        
        <form onSubmit={handleDeployUnifiedLiveExam} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div style={{ backgroundColor: 'rgba(2, 132, 199, 0.04)', padding: '18px', borderRadius: '10px', border: '1px solid rgba(2, 132, 199, 0.15)' }}>
            <label style={{ display: 'block', color: '#0284c7', fontSize: '11px', fontWeight: 'normal', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
              apply job role template
            </label>
            <select 
              value={selectedRoleTemplate} 
              onChange={(e) => onRoleSelectionInterceptor(e.target.value)}
              style={{ width: '100%', padding: '12px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '8px', fontSize: '14px', outline: 'none', fontWeight: 'normal', cursor: 'pointer' }}
            >
              <option value="">select job role</option>
              {safeJobRoles.map(role => (
                <option key={role.role_id} value={role.role_id}>{role.role_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', color: '#334155', fontSize: '12px', fontWeight: 'normal', marginBottom: '6px', textTransform: 'uppercase' }}>Exam Title</label>
            <input type="text" placeholder="e.g., Backend Developer Assessment" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} required style={{ width: '100%', padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '8px', fontSize: '14px', outline: 'none' }} />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: 'normal' }}>START PORTAL WINDOW</label>
              <input type="datetime-local" value={startWindow} onChange={(e) => setStartWindow(e.target.value)} required style={{ width: '100%', padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none' }} />
            </div>
            <div>
              <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '4px', fontWeight: 'normal' }}>END PORTAL WINDOW</label>
              <input type="datetime-local" value={endWindow} onChange={(e) => setEndWindow(e.target.value)} required style={{ width: '100%', padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', boxSizing: 'border-box', outline: 'none' }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: 'normal', color: '#475569', textTransform: 'uppercase' }}>duration</label>
              <span style={{ fontSize: '14px', fontWeight: 'normal', color: '#0284c7' }}>{examDuration} Minutes</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <input type="range" min="15" max="180" step="5" value={examDuration} onChange={(e) => setExamDuration(Number(e.target.value))} style={{ flex: 1, accentColor: '#0284c7', cursor: 'pointer' }} />
            </div>
          </div>
          
          <div style={{ padding: '16px', backgroundColor: '#f1f5f9', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '14px', border: '1px solid #cbd5e1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '13px', fontWeight: 'normal', display: 'block', color: '#0f172a' }}>Enable Negative marking</span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>Subtracts 1 point</span>
              </div>
              <input type="checkbox" checked={enableNegativeMarking} onChange={(e) => setEnableNegativeMarking(e.target.checked)} style={{ width: '18px', height: '18px', cursor: 'pointer' }} />
            </div>
          </div>

          {/* CODING QUESTION MATRIX GRID */}
          <div style={{ marginTop: '10px' }}>
            <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal', color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '10px' }}>Coding question distribution</span>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #0284c7' }}>
              <span style={{ fontSize: '14px', fontWeight: 'normal', minWidth: '150px', color: '#0369a1' }}>Coding Type Question</span>
              <div style={{ display: 'flex', gap: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#27ae60', fontWeight: 'normal' }}>
                  Easy: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.easy || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'easy', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#d35400', fontWeight: 'normal' }}>
                  Med: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.medium || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'medium', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#c0392b', fontWeight: 'normal' }}>
                  Hard: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.hard || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'hard', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} />
                </label>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '10px' }}>
            <span style={{ display: 'block', fontSize: '12px', fontWeight: 'normal', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '10px' }}>Topic wise question distribution</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {safeTopics.filter(t => t && t.topic_name && String(t.topic_name).toUpperCase().trim() !== 'CODING').map(t => (
                <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <span style={{ fontSize: '14px', fontWeight: 'normal', minWidth: '150px', color: '#1e293b' }}>{t.topic_name}</span>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#27ae60' }}>Easy: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.easy || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'easy', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#d35400' }}>Med: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.medium || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'medium', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#c0392b' }}>Hard: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.hard || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'hard', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isDeploying}
            style={{ width: '100%', padding: '14px', backgroundColor: isDeploying ? '#94a3b8' : '#0284c7', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'normal', cursor: isDeploying ? 'not-allowed' : 'pointer', fontSize: '15px', marginTop: '10px', textTransform: 'uppercase', letterSpacing: '0.3px' }}
          >
            {isDeploying ? 'Deploying Assessment...' : 'deploy exam'}
          </button>
        </form>

        {generatedExamLink && (
          <div style={{ marginTop: '20px', padding: '16px', backgroundColor: 'rgba(16, 185, 129, 0.06)', border: '1px dashed #10b981', borderRadius: '8px', textAlign: 'left' }}>
            <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 'normal', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
               Shareable Link Address:
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input 
                type="text" 
                readOnly 
                value={generatedExamLink} 
                onClick={(e) => e.target.select()} 
                style={{ flex: 1, fontSize: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', padding: '10px', borderRadius: '6px', fontFamily: 'monospace', outline: 'none', cursor: 'pointer' }} 
              />
              <button 
                type="button" 
                onClick={() => {
                  navigator.clipboard.writeText(generatedExamLink);
                  alert("Link copied over to clipboard!");
                }}
                style={{ padding: '0 16px', backgroundColor: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'normal', fontSize: '12px', cursor: 'pointer' }}
              >
                Copy
              </button>
            </div>
          </div>
        )}
      </div>
      
      {!isRecruiter && safeActiveSchedules.length > 0 && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '24px', borderRadius: '12px' }}>
          <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#334155', textTransform: 'uppercase', fontWeight: 'normal' }}>
            Live Assessments (Most Recent 5)
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {safeActiveSchedules.map(sch => {
              const targetExamId = sch.exam_id || sch.schedule_id;
              const absoluteLaunchLink = `${window.location.origin}/knowledgecheck/exam/launch?id=${targetExamId}`;

              return (
                <div key={sch.schedule_id} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', backgroundColor: '#f1f5f9', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ color: '#0f172a', fontSize: '14px' }}>{sch.exam_title}</span> 
                      <span style={{ color: '#64748b', marginLeft: '10px', fontSize: '12px' }}>({sch.duration_minutes || 60} Mins)</span>
                    </div>
                    <span style={{ 
                      padding: '4px 10px', 
                      borderRadius: '4px', 
                      background: sch.status === 'Active' ? 'rgba(34,197,94,0.15)' : sch.status === 'Upcoming' || sch.status === 'Scheduled' ? 'rgba(2,132,199,0.15)' : 'rgba(100,116,139,0.15)', 
                      color: sch.status === 'Active' ? '#27ae60' : sch.status === 'Upcoming' || sch.status === 'Scheduled' ? '#0284c7' : '#64748b', 
                      fontWeight: 'normal', 
                      fontSize: '11px' 
                    }}>
                      {sch.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', backgroundColor: '#ffffff', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', marginTop: '4px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 'normal', color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>
                      Exam Link:
                    </span>
                    <input 
                      type="text" 
                      readOnly 
                      value={absoluteLaunchLink} 
                      onClick={(e) => e.target.select()} 
                      style={{ flex: 1, fontSize: '12px', border: 'none', backgroundColor: 'transparent', color: '#334155', fontFamily: 'monospace', outline: 'none', cursor: 'pointer' }} 
                    />
                    <button 
                      type="button" 
                      onClick={() => {
                        navigator.clipboard.writeText(absoluteLaunchLink);
                        alert(`Copied link for "${sch.exam_title}" directly to clipboard!`);
                      }}
                      style={{ padding: '4px 10px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'normal', fontSize: '11px', cursor: 'pointer' }}
                    >
                      Copy
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}