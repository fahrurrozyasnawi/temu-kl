import React, {
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import {
  Box,
  Button,
  Card,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import DocumentUpload from 'ui-component/components/DocumentUpload';
import WaterAssesments from 'utils/assesments/water';
import * as XLSX from 'xlsx';

import { yupResolver } from '@hookform/resolvers/yup';
import * as Yup from 'yup';

// icons
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { WaterContext } from 'contexts/WaterContext';
import CustomDatePicker from 'ui-component/components/forms/CustomDatePicker';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import API from 'api';
import { generateAssesments } from 'utils/offlineAssesment';
import { calculateWaterScore } from 'utils/score';
import { logError } from 'utils/logError';

const AssesmentOffline = () => {
  const { _id } = useParams();
  const navigate = useNavigate();

  const initialValues = {
    water: _id,
    reviewer: '', // jenis (Depot, Gerai pangan, dll)
    assesmentDate: undefined
  };

  const validationSchema = Yup.object().shape({
    reviewer: Yup.string().required('Nama pemeriksa tidak boleh kosong'),
    assesmentDate: Yup.date().required('Tanggal tidak boleh kosong')
  });

  // context
  const { getDataWater, dataWater } = useContext(WaterContext);

  // useState
  const [isSubmit, setIsSubmit] = useState(false);
  const [fileName, setFileName] = useState('');

  // use effect
  useEffect(() => {
    const fetchData = async () => {
      await getDataWater(_id);
    };

    fetchData();

    return () => {};
  }, []);

  const handleClose = () => {
    reset(initialValues);
    setFileName('');
    navigate(-1);
  };

  const handleDocument = useCallback((acceptedFiles) => {
    const reader = new FileReader();

    // validate data
    // If filename doesnt match with type, it will be return alert
    const file = acceptedFiles[0];
    const filename = file.name.split('_');
    if (!filename.includes(dataWater?.type)) {
      toast.error(`Harap masukkan file data peniliaian ${dataWater?.type}`);
      return;
    }

    reader.onload = (e) => {
      const data = e.target.result;
      const workbook = XLSX.read(data, { type: 'binary' });
      const sheetName = workbook.SheetNames[0];
      const workSheet = workbook.Sheets[sheetName];

      const jsonData = XLSX.utils.sheet_to_json(workSheet);

      const assesmentTemplate = WaterAssesments.find(
        (i) => i.name === dataWater?.type
      ).assesment;

      let dataGenerated;
      try {
        dataGenerated = generateAssesments(assesmentTemplate, jsonData);
      } catch (error) {
        toast.error(error.message);
        return;
      }

      setValue('assesments', dataGenerated);
      setFileName(file.name);
    };
    reader.readAsBinaryString(acceptedFiles[0]);
  });

  const {
    handleSubmit,
    reset,
    control,
    register,
    setValue,
    formState: { errors }
  } = useForm({
    resolver: yupResolver(validationSchema),
    defaultValues: initialValues
  });

  const onSubmit = async (values) => {
    setIsSubmit(true);

    // check if user has uploaded file
    if (!fileName) {
      toast.error('Harap mengupload file terlebih dahulu!!');
      return;
    }

    values.score = calculateWaterScore(values.assesments);

    await API.postWaterAssement(values, { type: dataWater?.type })
      .then((res) => {
        handleClose();
        toast.success('Berhasil menambah data');
      })
      .catch((err) => {
        logError('err post tpp assesment', err);
        toast.error('Terjadi kesalahan, silahkan dicoba beberapa saat lagi');
      });
  };

  return (
    <Fragment>
      <Box mb={2}>
        <IconButton onClick={() => handleClose()}>
          <ArrowBackIcon />
        </IconButton>
      </Box>

      <Card sx={{ p: 3 }}>
        <Grid container spacing={2} alignItems="center" justifyContent="center">
          <Grid item xs={12}>
            <Typography variant="h5">Penilaian Offline</Typography>
          </Grid>
          <Grid item xs={12} md={6}>
            <form onSubmit={handleSubmit(onSubmit)}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    disabled
                    label="Nama TFU"
                    fullWidth
                    value={dataWater.name}
                    InputLabelProps={{ shrink: !!dataWater.name }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    disabled
                    label="Alamat TFU"
                    fullWidth
                    value={dataWater.address}
                    InputLabelProps={{ shrink: !!dataWater.address }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    disabled
                    label="Jenis TFU"
                    fullWidth
                    value={dataWater.type}
                    InputLabelProps={{ shrink: !!dataWater.type }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Pemeriksa"
                    {...register('reviewer')}
                    error={errors.reviewer?.message}
                    helperText={errors.reviewer?.message}
                  />
                </Grid>
                <Grid item xs={12}>
                  <CustomDatePicker
                    name="assesmentDate"
                    format="dd/MM/yyyy"
                    control={control}
                  />
                </Grid>
                <Grid item xs={12}>
                  <DocumentUpload onDrop={handleDocument} filename={fileName} />
                </Grid>
                <Grid item xs={12}>
                  <Stack direction="row" gap={2} justifyContent="flex-end">
                    <Button
                      type="submit"
                      disableElevation
                      variant="contained"
                      color="primary"
                    >
                      Simpan
                    </Button>
                    <Button
                      disableElevation
                      variant="contained"
                      color="grey"
                      onClick={() => handleClose()}
                    >
                      Batal
                    </Button>
                  </Stack>
                </Grid>
              </Grid>
            </form>
          </Grid>
        </Grid>
      </Card>
    </Fragment>
  );
};

export default AssesmentOffline;
