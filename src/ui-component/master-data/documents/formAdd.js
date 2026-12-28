import {
  Autocomplete,
  Box,
  Button,
  Dialog,
  Grid,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import API from 'api';
import { AuthContext } from 'contexts/AuthContext';
import React, {
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as Yup from 'yup';
import { toast } from 'react-hot-toast';
import CustomAutocomplete from 'ui-component/components/forms/CustomAutocomplete';
import { MasterDataContext } from 'contexts/MasterData';
import TPPAssesments from 'utils/assesments/tpp';
import CustomDatePicker from 'ui-component/components/forms/CustomDatePicker';
import FileUploadDropzone from 'ui-component/components/forms/FileUploadDropzone';
import useSubmitLock from 'hooks/useSubmitLock';
import { DOCUMENT_EXTENSIONS } from 'utils/files';
import { logError } from 'utils/logError';

const FormAdd = ({
  open,
  onClose,
  edit,
  data,
  updateState,
  preview = false
}) => {
  // context
  const { dataUser } = useContext(AuthContext);

  // state
  const { isSubmit, lock, unlock } = useSubmitLock();
  const [file, setFile] = useState(null); // file yang akan diunggah
  const [files, setFiles] = useState([]);

  const initialValues = {
    name: data?.name || '',
    type: data?.type || '', // jenis (Depot, Gerai pangan, dll)
    filename: data?.filename || ''
  };

  const validationSchema = Yup.object().shape({
    name: Yup.string().required('Nama tidak boleh kosong'),
    type: Yup.string().required('Jenis tidak boleh kosong')
  });

  const {
    register,
    control,
    watch,
    getValues,
    reset,
    handleSubmit,
    formState: { errors }
  } = useForm({
    resolver: yupResolver(validationSchema),
    defaultValues: initialValues
  });

  // update state
  useEffect(() => {
    reset(initialValues);
    setFile(null);
    setFiles(edit && data ? [{ name: data?.filename }] : []);
  }, [data, reset]);

  // form tidak dilepas saat dialog ditutup, jadi isinya dikosongkan di sini
  const closeForm = () => {
    reset(initialValues);
    setFile(null);
    setFiles([]);
    onClose();
  };

  const onSubmit = async (values) => {
    if (!edit && !file) {
      toast.error('Harap memilih file terlebih dahulu');
      return;
    }
    if (!lock()) return;

    const payload = {
      ...values,
      filename: file ? file.name : data?.filename || ''
    };

    // data disimpan lebih dulu: backend menolak nama file yang sudah ada
    try {
      const res = edit
        ? await API.putDocument(data?._id, payload)
        : await API.postDocument(payload);
      // saat 401, interceptor mengalihkan ke login dan tidak memberi respons
      if (!res) {
        unlock();
        return;
      }
    } catch (err) {
      logError('err save document', err);
      toast.error(
        err.response?.data?.msg || 'Terjadi kesalahan, silahkan coba kembali'
      );
      unlock();
      return;
    }

    try {
      if (file) await uploadFile(file);
      toast.success(edit ? 'Berhasil mengubah data' : 'Berhasil menambah data');
    } catch (err) {
      logError('err upload document', err);
      const reason = err.response?.data?.msg;
      toast.error(
        'Data tersimpan, tetapi file belum terunggah' +
          (reason ? ` (${reason})` : '') +
          '. Unggah ulang lewat Edit.'
      );
    }

    updateState((prev) => !prev);
    closeForm();
    unlock();
  };

  const uploadFile = async (selected) => {
    const form = new FormData();
    form.append('doc', selected);

    const res = await API.uploadDocument(form);
    if (!res) throw new Error('Upload tanpa respons');
  };

  const handleDropFile = useCallback((acceptedFiles, fileRejections) => {
    if (acceptedFiles.length + fileRejections.length > 1) {
      toast.error('Hanya boleh memilih satu file');
      return;
    }
    if (fileRejections.length > 0) {
      toast.error(
        `Jenis file tidak diizinkan. Gunakan: ${DOCUMENT_EXTENSIONS.join(', ')}`
      );
      return;
    }

    const maxSize = 2 * 1024 * 1024;

    // const timestamps = new Date().getTime();
    acceptedFiles.forEach((file) => {
      if (file.size > maxSize) {
        toast.error(
          'Ukuran file terlalu besar. Pastikan ukuran file tidak lebih dari 2 MB'
        );
        return;
      }
      setFiles(acceptedFiles);
      setFile(file);
    });
  }, []);

  const handleRemoveFile = () => {
    setFiles([]);
    setFile(null);
  };

  // console.log('get values', watch('type'));

  return (
    <Dialog open={open}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Box sx={{ p: 3 }}>
          <Typography mb={2} variant="h4">
            Tambah Data
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                disabled={preview || edit}
                fullWidth
                id="outlined-select-currency"
                select
                label="Jenis Dokumen"
                {...register('type')}
                SelectProps={{
                  native: true
                }}
                error={errors.type?.message}
                helperText={errors.type?.message}
              >
                <option value=""></option>
                <option value="content">Materi/Konten</option>
                <option value="sanitary">Klinik Sanitasi</option>
                <option value="water">Penyehatan Air</option>
                <option value="tpp">TPP</option>
                <option value="tfu">TFU</option>
                <option value="healthyHouse">Penyehatan Rumah</option>
              </TextField>
            </Grid>

            <Grid item xs={12}>
              <TextField
                disabled={preview}
                label="Nama Dokumen"
                fullWidth
                {...register('name')}
                error={errors.name?.message}
                helperText={errors.name?.message}
              />
            </Grid>

            <Grid item xs={12}>
              <FileUploadDropzone
                files={files}
                title="Upload File"
                onDrop={handleDropFile}
                extensions={DOCUMENT_EXTENSIONS}
                handleRemoveFile={handleRemoveFile}
              />
            </Grid>

            <Grid item xs={12}>
              <Stack justifyContent="flex-end" direction="row" gap={1}>
                {!preview && (
                  <Button
                    type="submit"
                    variant="contained"
                    color="primary"
                    disabled={isSubmit}
                  >
                    Simpan
                  </Button>
                )}
                <Button
                  onClick={closeForm}
                  disabled={isSubmit}
                  variant="contained"
                  color="grey"
                >
                  {preview ? 'Tutup' : 'Batal'}
                </Button>
              </Stack>
            </Grid>
          </Grid>
        </Box>
      </form>
    </Dialog>
  );
};

export default FormAdd;
