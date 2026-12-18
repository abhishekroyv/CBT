import React from 'react';

export default function RoleTemplatesTab({
  handleCreateNewRoleTemplate,
  newRoleName,
  setNewRoleName,
  selectedRoleTemplate,
  handleSaveModifiedTemplateDefaults,
  handleTemplateSelectionChange,
  jobRoles,
  templateUpdateStatus,
  topics = [],
  examBlueprint = {},
  handleBlueprintCountChange
}) {

  // 🚀 ROBUST SOURCE FALLBACK GATEWAY: Resolves empty data loading arrays safely
  const safeJobRoles = Array.isArray(jobRoles) 
    ? jobRoles 
    : (jobRoles && Array.isArray(jobRoles.roles) ? jobRoles.roles : []);

  const safeTopics = Array.isArray(topics) ? topics : [];
  const safeBlueprint = examBlueprint || {};

  return (
    <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', padding: '28px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ borderBottom: '1px solid #cbd5e1', paddingBottom: '12px' }}>
        <h3 style={{ color: '#0f172a', margin: '0 0 4px 0', fontSize: '18px', fontWeight: '700' }}>Template Configuration Dashboard</h3>
        <p style={{ color: '#475569', fontSize: '13px', margin: 0 }}>Create new role profiles</p>
      </div>
      
      <form onSubmit={handleCreateNewRoleTemplate} style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', color: '#475569', fontSize: '11px', marginBottom: '6px', fontWeight: '700', textTransform: 'uppercase' }}>Create Fresh Template Role</label>
          <input type="text" placeholder="e.g., Backend Developer, Python Specialist, QA Architect..." value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} style={{ width: '100%', padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '8px', fontSize: '14px', outline: 'none' }} />
        </div>
        <button type="submit" style={{ padding: '12px 24px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '14px', height: '46px' }}>Initialize Profile</button>
      </form>

      <div style={{ backgroundColor: 'rgba(2, 132, 199, 0.04)', padding: '18px', borderRadius: '10px', border: '1px solid rgba(2, 132, 199, 0.15)', marginTop: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <label style={{ display: 'block', color: '#0284c7', fontSize: '12px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Select Template to Map Topics & Default Weights
          </label>
          {selectedRoleTemplate && (
            <button type="button" onClick={handleSaveModifiedTemplateDefaults} style={{ padding: '6px 12px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
              Save Template
            </button>
          )}
        </div>
        <select 
          value={selectedRoleTemplate} 
          onChange={(e) => handleTemplateSelectionChange(e.target.value)}
          style={{ width: '100%', padding: '12px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '8px', fontSize: '14px', outline: 'none', fontWeight: '600' }}
        >
          <option value="">-- Choose Template to Modify Weights --</option>
          {safeJobRoles.map(role => (
            <option key={role.role_id} value={role.role_id}>{role.role_name}</option>
          ))}
        </select>
        {templateUpdateStatus && <div style={{ color: '#0284c7', fontSize: '12px', marginTop: '6px', fontWeight: '600' }}>i {templateUpdateStatus}</div>}
      </div>

      {selectedRoleTemplate && (
        <div style={{ marginTop: '12px' }}>
          <span style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', textTransform: 'uppercase', marginBottom: '12px' }}>Configure Default Topic Criteria Weights</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            
            {/* Coding specific distribution row block matrix configuration item wrapper */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #0284c7' }}>
              <span style={{ fontSize: '14px', fontWeight: '700', minWidth: '150px', color: '#0369a1' }}>Coding Type Question</span>
              <div style={{ display: 'flex', gap: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#27ae60' }}>Easy: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.easy || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'easy', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#d35400' }}>Med: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.medium || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'medium', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#c0392b' }}>Hard: <input type="number" min="0" max="30" value={safeBlueprint["CODING"]?.hard || 0} onChange={(e) => handleBlueprintCountChange("CODING", 'hard', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
              </div>
            </div>

            {safeTopics.filter(t => t && t.topic_name && String(t.topic_name).toUpperCase().trim() !== 'CODING').map(t => (
              <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <span style={{ fontSize: '14px', fontWeight: '700', minWidth: '150px', color: '#1e293b' }}>{t.topic_name}</span>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#27ae60' }}>Easy: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.easy || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'easy', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#d35400' }}>Med: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.medium || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'medium', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#c0392b' }}>Hard: <input type="number" min="0" max="30" value={safeBlueprint[t.topic_id]?.hard || 0} onChange={(e) => handleBlueprintCountChange(t.topic_id, 'hard', e.target.value)} style={{ width: '45px', padding: '4px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center' }} /></label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}