import React, { useState } from 'react';

export default function Sidebar({ 
  currentUser, 
  onLogout, 
  newTopicName, 
  setNewTopicName, 
  onAddTopic, 
  topics, 
  onShowQuestions,
  isSidebarVisible,
  setIsSidebarVisible,
  onOpenAddQuestionForm,
  triggerPopup // Unified on-screen toast popup engine receiver
}) {
  // --- LOCAL ON-SCREEN CONFIRMATION MODAL STATE ---
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  if (!isSidebarVisible) return null;

  const isRecruiter = currentUser?.role === 'recruiter';

  // Intercept the form submission to elegantly inject the on-screen alert banner
  const handleFormSubmitInterceptor = async (e) => {
    e.preventDefault();
    
    // Validates whitespace to ensure a runtime crash won't hit using .trim()
    if (!newTopicName || !newTopicName.trim()) return;
    
    try {
      if (onAddTopic) {
        await onAddTopic(e);
        // 🚀 UPDATED: Adjusted success string to match the requested database toast message exactly
        if (triggerPopup) {
          triggerPopup("Topic successfully added to the Database", "success");
        }
      }
    } catch (err) {
      if (triggerPopup) {
        triggerPopup("Failed to add topic", "error");
      }
    }
  };

  return (
    <>
      <aside style={{ width: '280px', minWidth: '280px', backgroundColor: '#ffffff', borderRight: '1px solid #cbd5e1', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', boxSizing: 'border-box', height: '100%' }}>
        
        {/* Header Profile Summary Segment */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '18px', margin: '0', color: '#0284c7', fontWeight: '800', textTransform: 'capitalize' }}>Welcome Back</h2>
            <small style={{ color: '#475569', fontSize: '12px', fontWeight: '600' }}>Admin ID: <span style={{ fontFamily: 'monospace', color: '#0f172a' }}>{currentUser?.username}</span></small>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
            <button 
              onClick={() => setShowLogoutModal(true)} 
              style={{ fontSize: '11px', padding: '4px 10px', backgroundColor: '#ef4444', border: 'none', color: '#ffffff', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
            >
              Exit
            </button>
            
            <button 
              type="button"
              onClick={() => setIsSidebarVisible(false)} 
              title="Hide Menu"
              style={{ width: '28px', height: '28px', minWidth: '28px', backgroundColor: '#64748b', border: 'none', color: '#ffffff', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
            >
              ◂
            </button>
          </div>
        </div>
        
        <hr style={{ border: 0, borderTop: '1px solid #e2e8f0', margin: 0 }} />

        {/* Deploy/Add Topic Input Block Section */}
        {!isRecruiter && (
          <div>
            <h3 style={{ fontSize: '11px', margin: '0 0 10px 0', color: '#475569', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Add New Topic</h3>
            <form 
              onSubmit={handleFormSubmitInterceptor} 
              style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <input 
                type="text" 
                placeholder="Enter topic name..." 
                value={newTopicName} 
                onChange={(e) => setNewTopicName(e.target.value)} 
                style={{ padding: '10px 12px', borderRadius: '6px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', fontSize: '13px', outline: 'none', width: '100%', boxSizing: 'border-box' }} 
              />
              <button type="submit" style={{ padding: '10px', backgroundColor: '#10b981', color: '#FFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '13px' }}>Add Topic</button>
            </form>
          </div>
        )}

        {/* Action Button: Open Question Entry Modal/Form */}
        {!isRecruiter && typeof onOpenAddQuestionForm === 'function' && (
          <div>
            <button 
              type="button" 
              onClick={onOpenAddQuestionForm} 
              style={{ width: '100%', padding: '12px 14px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '13px', boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.15)' }}
            >
              + Add New Question Entry
            </button>
          </div>
        )}
      </aside>

      {/* MODAL DIALOG PORTAL */}
      {showLogoutModal && (
        <div style={{ 
          position: 'fixed', 
          inset: 0, 
          backgroundColor: 'rgba(15, 23, 42, 0.4)', 
          backdropFilter: 'blur(4px)', 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          zIndex: 999999 
        }}>
          <div style={{ 
            backgroundColor: '#ffffff', 
            padding: '28px', 
            borderRadius: '12px', 
            width: '360px', 
            textAlign: 'center', 
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            fontFamily: 'sans-serif'
          }}>
            <h3 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '18px', fontWeight: '700' }}>
              Are you sure you want to logout?
            </h3>
            <p style={{ color: '#64748b', fontSize: '13.5px', margin: '0 0 24px 0', lineHeight: '1.5' }}>
              
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                onClick={() => setShowLogoutModal(false)} 
                style={{ flex: 1, padding: '10px 16px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '14px' }}
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  setShowLogoutModal(false);
                  if (onLogout) onLogout();
                }} 
                style={{ flex: 1, padding: '10px 16px', backgroundColor: '#ef4444', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '14px' }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}