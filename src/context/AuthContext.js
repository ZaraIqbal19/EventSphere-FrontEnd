import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

function normalizeOrganizationRole(user) {
  return user?.role === 'admin' ? { ...user, role: 'organizer' } : user;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('eventsphere_user');
    const token = localStorage.getItem('eventsphere_token');
    if (!saved || !token) return null;
    try {
      return normalizeOrganizationRole(JSON.parse(saved));
    } catch {
      localStorage.removeItem('eventsphere_user');
      localStorage.removeItem('eventsphere_token');
      localStorage.removeItem('eventsphere_refresh_token');
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [welcomeNotice, setWelcomeNotice] = useState(null);
  const [logoutWarning, setLogoutWarning] = useState(null);

  useEffect(() => {
    if (user) localStorage.setItem('eventsphere_user', JSON.stringify(user));
    else localStorage.removeItem('eventsphere_user');
  }, [user]);

  const login = async (credentials) => {
    setLoading(true);
    try {
      const response = await authApi.login(credentials);
      const responseData = response.data?.data || response.data;
      if (!responseData?.user) {
        throw new Error(responseData?.message || 'Login response did not include a user');
      }
      if (!responseData?.token) {
        throw new Error(responseData?.message || 'Login response did not include an authentication token');
      }
      const authenticatedUser = normalizeOrganizationRole({
        ...responseData.user,
        role: responseData.user.role || 'attendee'
      });
      localStorage.setItem('eventsphere_user', JSON.stringify(authenticatedUser));
      setUser(authenticatedUser);
      localStorage.setItem('eventsphere_token', responseData.token);
      if (responseData.refreshToken) localStorage.setItem('eventsphere_refresh_token', responseData.refreshToken);
      setWelcomeNotice(authenticatedUser.role === 'attendee' ? {
        title: `Welcome Back, ${authenticatedUser.name}! 🎉`,
        message: "You're all set to discover amazing events and unforgettable experiences."
      } : null);
      setLogoutWarning(null);
      return authenticatedUser;
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('eventsphere_token')) {
      throw new Error('Sign in to load your profile.');
    }
    const response = await authApi.myProfile();
    const responseData = response.data?.data || response.data;
    if (responseData?.success === false) {
      throw new Error(responseData.message || 'Unable to load your profile');
    }
    const profile = responseData?.user || responseData?.profile || responseData;
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)
      || !['id', '_id', 'email', 'name'].some(key => profile[key] != null)) {
      throw new Error(responseData?.message || 'Profile response did not include a user');
    }

    const savedUser = localStorage.getItem('eventsphere_user');
    const currentUser = savedUser ? JSON.parse(savedUser) : {};
    const refreshedUser = normalizeOrganizationRole({
      ...currentUser,
      ...profile,
      id: profile.id || profile._id || currentUser.id,
      role: profile.role || currentUser.role || 'attendee'
    });
    localStorage.setItem('eventsphere_user', JSON.stringify(refreshedUser));
    setUser(refreshedUser);
    return refreshedUser;
  }, []);

  const register = async (payload) => {
    setLoading(true);
    try {
      const role = payload.role || 'attendee';
      if (!['attendee', 'exhibitor'].includes(role)) {
        throw new Error('Public registration is limited to attendee and exhibitor accounts.');
      }
      const response = await authApi.register({ ...payload, role });
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false) {
        throw new Error(responseData.message || 'Unable to create account');
      }
      return responseData;
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (payload) => {
    setLoading(true);
    try {
      const response = await authApi.verifyOtp(payload);
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false || responseData?.verified === false) {
        throw new Error(responseData.message || 'Unable to verify email address');
      }

      const verifiedUser = responseData?.user;
      if (verifiedUser && responseData?.token) {
        const authenticatedUser = normalizeOrganizationRole({
          ...verifiedUser,
          role: verifiedUser.role || 'attendee'
        });
        localStorage.setItem('eventsphere_user', JSON.stringify(authenticatedUser));
        localStorage.setItem('eventsphere_token', responseData.token);
        if (responseData.refreshToken) localStorage.setItem('eventsphere_refresh_token', responseData.refreshToken);
        setUser(authenticatedUser);
        setWelcomeNotice(authenticatedUser.role === 'attendee' ? {
          title: 'Welcome to EventSphere!',
          message: 'Your journey to amazing experiences starts here.'
        } : null);
        setLogoutWarning(null);
        return authenticatedUser;
      }
      return null;
    } finally {
      setLoading(false);
    }
  };

  const verifyEmailChange = async (payload) => {
    setLoading(true);
    try {
      const response = await authApi.verifyEmailChange(payload);
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false || responseData?.verified === false) {
        throw new Error(responseData.message || 'Unable to verify the email address change');
      }

      const returnedProfile = responseData?.user || responseData?.profile;
      const verifiedEmail = payload.email || responseData?.email;
      setUser(current => {
        if (!current) return current;
        const updatedUser = {
          ...current,
          ...(returnedProfile && typeof returnedProfile === 'object' ? returnedProfile : {}),
          ...(verifiedEmail && { email: verifiedEmail })
        };
        delete updatedUser.pendingEmail;
        return updatedUser;
      });
      return responseData;
    } finally {
      setLoading(false);
    }
  };

  const changeEmail = async (payload) => {
    setLoading(true);
    try {
      const response = await authApi.changeEmail(payload);
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false || responseData?.emailVerificationRequired !== true) {
        throw new Error(responseData?.message || 'Unable to start the email change');
      }
      const pendingEmail = responseData.pendingEmail || payload.newEmail;
      setUser(current => current ? { ...current, pendingEmail } : current);
      return { ...responseData, pendingEmail };
    } finally {
      setLoading(false);
    }
  };

  const resendEmailChangeOtp = async (payload) => {
    setLoading(true);
    try {
      const response = await authApi.resendEmailChangeOtp(payload);
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false) {
        throw new Error(responseData.message || 'Unable to resend the email change OTP');
      }
      return responseData;
    } finally {
      setLoading(false);
    }
  };

  const applyExhibitor = async (payload) => {
    setLoading(true);
    try {
      const response = await authApi.applyExhibitor(payload);
      const responseData = response.data?.data || response.data;
      if (responseData?.success === false || responseData?.applied === false) {
        throw new Error(responseData.message || 'Unable to apply as an exhibitor');
      }

      return responseData;
    } finally {
      setLoading(false);
    }
  };

  const getExhibitorStatus = useCallback(async () => {
    const response = await authApi.getExhibitorStatus();
    const responseData = response.data?.data || response.data;
    if (responseData?.success === false) {
      throw new Error(responseData.message || 'Unable to load exhibitor application status');
    }
    return responseData.applicationStatus;
  }, []);

  const deactivateAccount = async () => {
    const response = await authApi.deactivateAccount();
    const responseData = response.data?.data || response.data;
    if (responseData?.success === false || responseData?.deactivated === false) {
      throw new Error(responseData.message || 'Unable to deactivate your account');
    }

    localStorage.removeItem('eventsphere_token');
    localStorage.removeItem('eventsphere_refresh_token');
    localStorage.removeItem('eventsphere_user');
    setUser(null);
    setWelcomeNotice(null);
    setLogoutWarning(null);
    return responseData.message;
  };

  const endSession = async (revokeSessions, errorMessage) => {
    const token = localStorage.getItem('eventsphere_token');
    localStorage.removeItem('eventsphere_token');
    localStorage.removeItem('eventsphere_user');
    setUser(null);
    setWelcomeNotice(null);
    setLogoutWarning(null);

    if (!token) return;
    try {
      await revokeSessions(token);
    } catch (error) {
      setLogoutWarning({
        title: 'Signed out locally',
        message: `${errorMessage}: ${error.message || 'Unknown error'}`
      });
    }
  };

  const logout = () => endSession(authApi.logout, 'The server could not complete logout');
  const logoutAll = () => endSession(
    authApi.logoutAll,
    'This device was signed out, but the server could not end other sessions'
  );

  const updateUser = updates => {
    setUser(current => current ? { ...current, ...updates } : current);
  };

  const updateProfile = async payload => {
    const response = await authApi.updateProfile(payload);
    const responseData = response.data?.data || response.data;
    if (responseData?.success === false || responseData?.updated === false) {
      throw new Error(responseData.message || 'Unable to update your profile');
    }

    const emailVerificationRequired = responseData?.emailVerificationRequired === true;
    const returnedProfile = responseData?.user || responseData?.profile;
    const profileUpdates = returnedProfile && typeof returnedProfile === 'object'
      ? { ...payload, ...returnedProfile }
      : payload;
    setUser(current => current ? {
      ...current,
      ...profileUpdates,
      ...(emailVerificationRequired && { email: current.email })
    } : current);
    return { ...profileUpdates, emailVerificationRequired };
  };

  const clearWelcomeNotice = useCallback(() => setWelcomeNotice(null), []);
  const clearLogoutWarning = useCallback(() => setLogoutWarning(null), []);
  const isAuthenticated = Boolean(user && localStorage.getItem('eventsphere_token'));

  return (
    <AuthContext.Provider value={{ user, loading, login, register, verifyOtp, changeEmail, verifyEmailChange, resendEmailChangeOtp, applyExhibitor, getExhibitorStatus, deactivateAccount, refreshProfile, updateProfile, logout, logoutAll, updateUser, isAuthenticated, welcomeNotice, clearWelcomeNotice, logoutWarning, clearLogoutWarning }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
