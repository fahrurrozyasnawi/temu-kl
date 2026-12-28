import { createContext, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import StaticVar from 'config/StaticVar';
import { removeToken } from 'utils/token';
import { decodeToken, isExpired } from 'react-jwt';
import API from 'api';
import { logError } from 'utils/logError';
// import https from 'https';

export const AuthContext = createContext({});

const AuthProvider = (props) => {
  const [isAuth, setIsAuth] = useState(!!localStorage.getItem('token'));
  const [accessToken, setAccessToken] = useState(null);
  const [dataUser, setDataUser] = useState({});

  // status data user: 'loading' | 'ready' | 'error'
  const [userStatus, setUserStatus] = useState('loading');

  const logout = useCallback(() => {
    removeToken();

    setAccessToken(null);
    setDataUser({});
    setUserStatus('loading');
    setIsAuth(false);
  }, []);

  const getDataUser = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const username = decodeToken(token)?.username;
    // tanpa username, API mengembalikan semua user
    if (isExpired(token) || !username) {
      logout();
      return;
    }

    setUserStatus((prev) => (prev === 'ready' ? prev : 'loading'));

    try {
      const res = await API.getUsers({ username }, { timeout: 15000 });
      const user = res?.data?.data?.[0];

      // abaikan jawaban milik sesi sebelumnya
      if (localStorage.getItem('token') !== token) return;
      if (!user) throw new Error('User not found');

      setDataUser(user);
      setUserStatus('ready');
    } catch (err) {
      if (localStorage.getItem('token') !== token) return;

      logError('err get user', err);
      setUserStatus((prev) => (prev === 'ready' ? prev : 'error'));
    }
  }, [logout]);

  const saveTokensToLocalStorage = (token) => {
    localStorage.setItem('token', token);
    setAccessToken(token);
  };

  const login = async (data) => {
    // console.log("data", data);
    await axios({
      url: '/auth/login',
      // httpsAgent: new https.Agent({
      //   rejectUnauthorized: false
      // }),
      withCredentials: false,
      baseURL: StaticVar.URL_API,
      method: 'post',
      data: data
    })
      .then((res) => {
        const token = res.data.token;
        // console.log('token result', token);

        saveTokensToLocalStorage(token);
        setDataUser({});
        setUserStatus('loading');
        getDataUser();
        setIsAuth(true);

        // navigate("/");
      })
      .catch((err) => {
        logError('err login', err);
        throw Error(
          err.response?.data?.msg || 'Gagal masuk, silahkan coba lagi'
        );
      });
  };

  useEffect(() => {
    const fetchData = async () => {
      await getDataUser();
    };

    fetchData();
  }, [isAuth]);

  return (
    <AuthContext.Provider
      value={{
        isAuth,
        accessToken,
        dataUser,
        userStatus,
        login,
        logout,
        getDataUser
      }}
      {...props}
    />
  );
};

export default AuthProvider;
