import { useState } from 'react';
import Background from '../../assets/Background_img.png';
import Name from '../../assets/brand.png';
import { Eye, EyeOff } from 'lucide-react';
import { login, register } from '../../api/auth';
import { useNavigate } from 'react-router-dom';

function Login() {
  const [isRegister, setIsRegister] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();

  // =========================
  // REGISTER
  // =========================

  const handleRegister = async () => {
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Username and password are required.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);

    try {
      const data = await register(username, password);

      console.log('Registration successful:', data);

      // Switch back to login
      setIsRegister(false);

      // Clear password fields
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('Registration failed:', err);
      setError(err?.message || 'Registration failed. Try a different username.');
    } finally {
      setIsLoading(false);
    }
  };

  // =========================
  // LOGIN
  // =========================

  const handleLogin = async () => {
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Username and password are required.');
      return;
    }

    setIsLoading(true);

    try {
      const data = await login(username, password);

      console.log('Login successful:', data);

      localStorage.setItem('accessToken', data.accessToken);

      if (data.displayNameComplete) {
        navigate('/profile1', { replace: true });
      } else {
        navigate('/profile/', { replace: true });
      }
    } catch (err: any) {
      console.error('Login failed:', err);
      setError(err?.message || 'Incorrect username or password.');
    } finally {
      setIsLoading(false);
    }
  };

  // =========================
  // SWITCH LOGIN / REGISTER
  // =========================

  const handleSwitchMode = () => {
    setIsRegister(!isRegister);

    // Clear password fields and errors
    setPassword('');
    setConfirmPassword('');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    isRegister ? handleRegister() : handleLogin();
  };

  return (
    <div className="relative bg- min-h-screen w-full overflow-hidden bg-[#0a0a0b]">

      {/* Background Image — full-bleed on every device, dimmed just enough to stay legible */}
      <div className="absolute inset-0 ">
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/40 lg:bg-gradient-to-r lg:from-black lg:via-black/85 lg:to-black/10" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-10 sm:px-6 lg:flex-row lg:items-stretch lg:justify-end lg:px-16 lg:py-0">

        {/* Logo — top-center on mobile/tablet, top-left anchor on desktop */}
        <div className="mb-8 w-48 shrink-0 sm:w-56 lg:absolute lg:left-16 lg:top-50 lg:mb-0 lg:w-200 flex justify-center">
          <img src={Name} alt="GymBro" className="h-auto w-full object-contain" />
        </div>

        {/* Login/Register Card */}
        <div className="flex w-full max-w-[400px] flex-col items-center rounded-2xl border border-white/10 bg-black/60 p-6 shadow-2xl backdrop-blur-md sm:max-w-[440px] sm:p-8 lg:my-auto lg:w-[420px] lg:max-w-none lg:bg-black/70">

          <h1 className="mb-1 text-center text-[clamp(1.25rem,4vw,1.75rem)] font-extrabold tracking-tight text-white">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mb-6 text-center text-[clamp(0.75rem,2vw,0.875rem)] text-[#8b8b90]">
            {isRegister ? 'Start tracking your gains today.' : 'Log in to keep your streak going.'}
          </p>

          <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3 sm:gap-4">

            {/* Username */}
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-[clamp(0.875rem,2vw,1rem)] text-white placeholder-[#838181] outline-none transition focus:border-[#c6ff3d]/60 focus:ring-2 focus:ring-[#c6ff3d]/20"
            />

            {/* Password */}
            <div className="relative w-full">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 pr-12 text-[clamp(0.875rem,2vw,1rem)] text-white placeholder-[#838181] outline-none transition focus:border-[#c6ff3d]/60 focus:ring-2 focus:ring-[#c6ff3d]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Confirm Password */}
            {isRegister && (
              <div className="relative w-full">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 pr-12 text-[clamp(0.875rem,2vw,1rem)] text-white placeholder-[#838181] outline-none transition focus:border-[#c6ff3d]/60 focus:ring-2 focus:ring-[#c6ff3d]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-white"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            )}

            {/* Error message */}
            {error && (
              <p className="text-[clamp(0.75rem,2vw,0.8125rem)] text-red-400" role="alert">
                {error}
              </p>
            )}

            {/* Main Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="relative mt-3 h-[48px] w-full rounded-lg bg-[#c6ff3d] text-[clamp(0.875rem,2vw,1rem)] font-bold text-black transition hover:bg-[#d4ff66] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:mt-4 sm:h-[50px]"
            >
              {isLoading ? 'Please wait…' : isRegister ? 'Register' : 'Login'}
            </button>

          </form>

          {/* Switch */}
          <p className="mt-5 text-center text-[clamp(0.75rem,2vw,0.875rem)] text-[#838181]">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={handleSwitchMode}
              className="font-medium text-white hover:underline"
            >
              {isRegister ? 'Login' : 'Register'}
            </button>
          </p>

        </div>
      </div>
    </div>
  );
}

export default Login;
