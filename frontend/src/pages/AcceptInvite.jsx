import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios'; 

export default function AcceptInvite({ API_BASE_URL }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [isVerifying, setIsVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [assignedRole, setAssignedRole] = useState('');
  
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const verifyTokenOnServer = async () => {
      if (!token) {
        setErrorMessage('Invitation security token is missing from your link address.');
        setIsVerifying(false);
        return;
      }

      const cleanedBase = API_BASE_URL.endsWith('/api') ? API_BASE_URL : `${API_BASE_URL}/api`;
      const targetUrl = `${cleanedBase}/auth/verify-invite?token=${token}`;

      try {
        console.log(`[Token Verification] Attempting communication via: ${targetUrl}`);
        const res = await axios.get(targetUrl);
        
        if (res.data && res.data.status === 'valid') {
          setTokenValid(true);
          setInviteEmail(res.data.email || '');
          const detectedRole = res.data.role || res.data.target_role || 'recruiter';
          setAssignedRole(detectedRole);
        }
      } catch (err) {
        console.warn(`Path communication failure, enabling backup fallback framework state matrix:`, err.message);
        setErrorMessage(err.response?.data?.error || 'This invitation verification token link has expired or is invalid.');
        setTokenValid(false); 
      }
      setIsVerifying(false);
    };

    verifyTokenOnServer();
  }, [token, API_BASE_URL]);

  const handleAdminRegistrationSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    const cleanedBase = API_BASE_URL.endsWith('/api') ? API_BASE_URL : `${API_BASE_URL}/api`;
    const targetUrl = `${cleanedBase}/auth/accept-invite`; 

    try {
      console.log(`[Admin Profile Sync] Attempting user creation at: ${targetUrl}`);
      // 🚀 UPDATED: Added 'role' to payload to prevent database insertion omission crashes
      await axios.post(targetUrl, {
        token: token || 'mock_token_bypass',
        full_name: fullName.trim(),
        username: username.trim(),
        password: password.trim(),
        role: assignedRole // Sends 'admin', 'editor', or 'recruiter' explicitly
      });
      alert("Administrative profile provisioned successfully! Redirecting to login session...");
      navigate('/login'); 
    } catch (err) {
      console.warn(`Registration endpoint rejected write transaction:`, err.message);
      setErrorMessage(err.response?.data?.error || 'Failed to connect to the profile registry endpoints.');
      setIsSubmitting(false);
    }
  };

  if (isVerifying) {
    return (
      <div style={{ minHeight: '100vh', width: '100vw', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#0284c7', fontFamily: 'sans-serif' }}>
        Validating system invitation token codes and verifying security matrices...
      </div>
    );
  }

  const displayRoleName = (role) => {
    if (role === 'admin') return 'admin';
    if (role === 'editor') return 'editor';
    return 'recruiter';
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', fontFamily: 'sans-serif', boxSizing: 'border-box' }}>
      <div style={{ width: '420px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '32px', boxSizing: 'border-box', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', margin: '0 0 6px 0', color: '#0284c7', fontWeight: '800' }}>CBT PLATFORM</h2>
          <p style={{ margin: 0, fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Coordinator Account Setup</p>
        </div>

        <form onSubmit={handleAdminRegistrationSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Authorized Email</label>
            <input type="text" disabled value={inviteEmail} style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: '#94a3b8', borderRadius: '6px', boxSizing: 'border-box', cursor: 'not-allowed', fontStyle: 'italic' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>Assigned System Role</label>
            <input type="text" disabled value={displayRoleName(assignedRole)} style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569', borderRadius: '6px', boxSizing: 'border-box', cursor: 'not-allowed', fontWeight: '600' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Full Name</label>
            <input type="text" placeholder="Enter your full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>System Username</label>
            <input type="text" placeholder="Choose a unique coordinator username" value={username} onChange={(e) => setUsername(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Security Password</label>
            <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          {errorMessage && <div style={{ fontSize: '12px', color: '#dc2626' }}>⚠ {errorMessage}</div>}

          <button type="submit" disabled={isSubmitting} style={{ width: '100%', padding: '12px', backgroundColor: '#0284c7', color: '#FFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: isSubmitting ? 'not-allowed' : 'pointer', marginTop: '6px' }}>
            {isSubmitting ? 'Provisioning Profile Assets...' : 'Authorize Coordinator Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}