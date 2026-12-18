import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import AcceptInvite from './AcceptInvite'; 

export default function Login({ API_BASE_URL, setCurrentUser }) {
  const navigate = useNavigate();
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [launchIdState, setLaunchIdState] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 🛠️ HARD RESOLUTION FOR NETWORK IP TESTING
  const resolvedBaseUrl = 
    !API_BASE_URL || API_BASE_URL.includes('localhost') || API_BASE_URL.includes('127.0.0.1')
      ? 'http://10.17.1.168:5000' 
      : API_BASE_URL;

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const lId = urlParams.get('launch');
    if (lId) {
        setLaunchIdState(lId);
        localStorage.removeItem('cbt_session_user');
        if (typeof setCurrentUser === 'function') setCurrentUser(null);
    }
  }, [setCurrentUser]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsLoading(true); 

    const formFields = e.target.elements;
    const typedUsername = formFields.username?.value || username;
    const typedPassword = formFields.password?.value || password;

    if (!typedUsername.trim() || !typedPassword.trim()) {
      setAuthError('All credential entry blocks are mandatory');
      setIsLoading(false);
      return;
    }

    try {
      const cleanedBase = resolvedBaseUrl.endsWith('/api') ? resolvedBaseUrl : `${resolvedBaseUrl}/api`;
      const targetUrl = `${cleanedBase}/auth/login`;

      console.log(`[Unified Form Dispatch] Authenticating user: ${typedUsername} via ${targetUrl}`);

      const res = await axios.post(targetUrl, { 
        username: typedUsername.trim(), 
        password: typedPassword.trim() 
      }, {
        withCredentials: true 
      });
      
      if (res.data && res.data.user) {
        // 🚀 FIX: Preserve the exact role string instead of forcing non-admins to 'candidate'
        const serverRole = String(res.data.user.role).toLowerCase().trim();
        const structuralRole = ['admin', 'editor', 'recruiter', 'candidate'].includes(serverRole) 
          ? serverRole 
          : 'candidate';
        
        const userPayload = {
          id: res.data.user.id || res.data.user.user_id || 1,
          username: res.data.user.username || typedUsername.trim(),
          fullName: res.data.user.full_name || res.data.user.username || (structuralRole === 'candidate' ? 'Candidate' : 'Staff Coordinator'),
          role: structuralRole 
        };

        console.log("[Auth Success] Setting clean dynamic user payload:", userPayload);

        localStorage.setItem('cbt_session_user', JSON.stringify(userPayload));
        setCurrentUser(userPayload); 
        
        const urlParams = new URLSearchParams(window.location.search);
        const launchId = urlParams.get('launch') || launchIdState;

        // 🚀 FIX: Route admin, editor, and recruiter roles directly to the /dashboard view
        if (['admin', 'editor', 'recruiter'].includes(structuralRole)) {
          navigate('/dashboard');
        } else if (structuralRole === 'candidate' && launchId) {
          navigate(`/exam-session/${launchId}`);
        } else {
          navigate('/portal');
        }
      }
    } catch (err) {
      setIsLoading(false); 
      console.error("[Login Engine Error Path]", err);
      
      if (err.message === "Network Error") {
        setAuthError("Network Connection Refused. Ensure Flask is actively running on host 0.0.0.0:5000 and matching firewall exceptions exist.");
      } else {
        setAuthError(err.response?.data?.message || err.response?.data?.error || 'Login authorization mismatch.');
      }
    }
  };

  const urlParams = new URLSearchParams(window.location.search);
  const isInviteFlow = urlParams.get('accept-invite') === 'true';

  if (isInviteFlow) {
    return <AcceptInvite API_BASE_URL={resolvedBaseUrl} />;
  }

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', fontFamily: 'sans-serif' }}>
      <div style={{ width: '400px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '32px', boxSizing: 'border-box', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', margin: '0 0 6px 0', color: '#0d72d1', fontWeight: '800' }}>Computer Based Test</h2>
          <p style={{ margin: 0, fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Unified Portal Gateway</p>
        </div>

        <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Username</label>
            <input type="text" name="username" placeholder="Enter username" value={username} onChange={(e) => setUsername(e.target.value)} required disabled={isLoading} style={{ width: '100%', padding: '10px 12px', backgroundColor: isLoading ? '#e2e8f0' : '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Password</label>
            <input type="password" name="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={isLoading} style={{ width: '100%', padding: '10px 12px', backgroundColor: isLoading ? '#e2e8f0' : '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          {authError && <div style={{ fontSize: '12px', color: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.05)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.15)' }}>⚠ {authError}</div>}

          <button type="submit" disabled={isLoading} style={{ width: '100%', padding: '12px', backgroundColor: isLoading ? '#94a3b8' : '#0d72d1', color: '#FFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: isLoading ? 'not-allowed' : 'pointer' }}>
            {isLoading ? 'Authenticating...' : 'Authenticate Session'}
          </button>

          <p style={{ margin: '4px 0 0 0', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>New Candidate? <Link to="/signup" style={{ color: '#0284c7' }}>Sign Up</Link></p>
        </form>
      </div>
    </div>
  );
}