import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';

function Dashboard() {
    const [user, setUser] = useState(null);
    const [balance, setBalance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [checkingBalance, setCheckingBalance] = useState(false);
    const [balanceRevealed, setBalanceRevealed] = useState(false);
    const navigate = useNavigate();

    // Verify token on mount
    useEffect(() => {
        verifyToken();
    }, []);

    const verifyToken = async () => {
        try {
            const response = await fetch('/api/verify', {
                method: 'GET',
                credentials: 'include'
            });

            const data = await response.json();

            if (!response.ok) {
                // Token invalid or expired, redirect to login
                navigate('/login');
                return;
            }

            setUser(data.user);
        } catch (error) {
            console.error('Verification error:', error);
            navigate('/login');
        } finally {
            setLoading(false);
        }
    };

    const handleCheckBalance = async () => {
        setCheckingBalance(true);

        try {
            const response = await fetch('/api/balance', {
                method: 'GET',
                credentials: 'include'
            });

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 401) {
                    navigate('/login');
                    return;
                }
                throw new Error(data.error || 'Failed to fetch balance');
            }

            // Small delay for effect
            setTimeout(() => {
                setBalance(data.balance);
                setBalanceRevealed(true);

                // Trigger confetti celebration
                triggerConfetti();
            }, 300);
        } catch (error) {
            console.error('Balance error:', error);
        } finally {
            setCheckingBalance(false);
        }
    };

    const triggerConfetti = () => {
        const duration = 2000;
        const end = Date.now() + duration;

        // Create multiple bursts
        const colors = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b'];

        const frame = () => {
            confetti({
                particleCount: 3,
                angle: 60,
                spread: 55,
                origin: { x: 0, y: 0.7 },
                colors: colors
            });
            confetti({
                particleCount: 3,
                angle: 120,
                spread: 55,
                origin: { x: 1, y: 0.7 },
                colors: colors
            });

            if (Date.now() < end) {
                requestAnimationFrame(frame);
            }
        };

        frame();
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/logout', {
                method: 'POST',
                credentials: 'include'
            });
        } catch (error) {
            console.error('Logout error:', error);
        }

        navigate('/login');
    };

    if (loading) {
        return (
            <div className="container">
                <div className="dashboard-card">
                    <div className="spinner" style={{ margin: '0 auto' }}></div>
                </div>
            </div>
        );
    }

    return (
        <div className="container">
            <div className="dashboard-card">
                <div className="dashboard-header">
                    <h1 className="welcome-text">Welcome, {user?.username}!</h1>
                    <p>Your Kodbank Account</p>
                </div>

                <div className="balance-card">
                    <div className="balance-label">Current Balance</div>

                    {!balanceRevealed ? (
                        <div className="balance-hidden">
                            ••••••••
                        </div>
                    ) : (
                        <div className={`balance-amount ${balanceRevealed ? 'revealed' : ''}`}>
                            <span className="currency">$</span>
                            {typeof balance === 'number'
                                ? balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                                : balance
                            }
                        </div>
                    )}
                </div>

                <div className="dashboard-actions">
                    <button
                        className="btn btn-primary btn-balance"
                        onClick={handleCheckBalance}
                        disabled={checkingBalance || balanceRevealed}
                    >
                        {checkingBalance ? (
                            <>
                                <span className="spinner"></span>
                                Checking...
                            </>
                        ) : balanceRevealed ? (
                            'Balance Revealed! 🎉'
                        ) : (
                            'Check Balance'
                        )}
                    </button>

                    <button
                        className="btn btn-secondary btn-logout"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;
