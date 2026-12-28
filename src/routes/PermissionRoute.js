import PropTypes from 'prop-types';
import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { Button, Stack, Typography } from '@mui/material';

import { AuthContext } from 'contexts/AuthContext';
import Loader from 'ui-component/Loader';
import { isForbidden } from 'utils/permissions';

// Halaman baru ditampilkan setelah data user (daftar larangannya) tersedia
const PermissionRoute = ({ permissions, children }) => {
  const { dataUser, userStatus, getDataUser, logout } = useContext(AuthContext);

  if (userStatus === 'error') {
    return (
      <Stack alignItems="center" gap={2} py={6}>
        <Typography>Gagal memuat data pengguna.</Typography>
        <Stack direction="row" gap={1}>
          <Button variant="contained" onClick={() => getDataUser()}>
            Coba lagi
          </Button>
          <Button variant="outlined" onClick={() => logout()}>
            Keluar
          </Button>
        </Stack>
      </Stack>
    );
  }

  if (userStatus !== 'ready') {
    return <Loader />;
  }

  if (permissions.some((p) => isForbidden(p, dataUser?.permissions))) {
    return <Navigate to="/dashboard/default" replace />;
  }

  return children;
};

PermissionRoute.propTypes = {
  permissions: PropTypes.arrayOf(PropTypes.string).isRequired,
  children: PropTypes.node
};

export default PermissionRoute;
