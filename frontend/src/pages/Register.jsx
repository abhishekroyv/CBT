import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios'; 

export default function Register({ API_BASE_URL }) {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    try {
      // ✅ FIXED: Standardized path mapping to eliminate duplicate sub-scopes safely
      const cleanedBase = API_BASE_URL.endsWith('/api') ? API_BASE_URL : `${API_BASE_URL}/api`;
      const targetUrl = `${cleanedBase}/auth/candidate/register`;

      console.log(`[Register Dispatch] Sending candidate info to: ${targetUrl}`);

      await axios.post(targetUrl, { 
        username: username.trim(), 
        full_name: fullName.trim(), 
        email: email.trim(), 
        password: password.trim() 
      });

      alert("Registration successful!");
      navigate('/');
    } catch (err) {
      console.error('[Register Engine Error Path]', err);
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Unable to reach the registration server. Check that the backend is running and the API URL is reachable.'
      );
    }
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', fontFamily: 'sans-serif' }}>
      <div style={{ width: '400px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '32px', boxSizing: 'border-box', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', margin: '0 0 6px 0', color: '#0284c7', fontWeight: '800' }}>CBT PORTAL</h2>
          <p style={{ margin: 0, fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Candidate Sign Up</p>
        </div>

        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Full Name</label>
            <input type="text" placeholder="e.g., Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Username</label>
            <input type="text" placeholder="Choose a unique username" value={username} onChange={(e) => setUsername(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Email</label>
            <input type="email" placeholder="username@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '11px', color: '#475569', textTransform: 'uppercase' }}>Password</label>
            <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ width: '100%', padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }} />
          </div>

          {error && <div style={{ fontSize: '12px', color: '#dc2626' }}>⚠ {error}</div>}

          <button type="submit" style={{ width: '100%', padding: '12px', backgroundColor: '#10b981', color: '#FFF', border: 'none', borderRadius: '6px', fontWeight: '700', cursor: 'pointer' }}>
            Create Account
          </button>

          <p style={{ margin: '8px 0 0 0', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>
            Already registered? <Link to="/" style={{ color: '#0284c7', textDecoration: 'underline' }}>Log In</Link>
          </p>
        </form>
      </div>
    </div>
  );
}