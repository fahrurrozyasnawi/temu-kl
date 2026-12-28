import React, { Fragment } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Typography, Box, IconButton, Tooltip } from '@mui/material';

// icons
import DifferenceIcon from '@mui/icons-material/Difference';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DeleteIcon from '@mui/icons-material/Delete';

import moment from 'moment';
import { filterActionButtons } from 'utils/permissions';

const columnHelper = createColumnHelper();

const ColumnHelperReport = (callback) => [
  columnHelper.accessor('report.period', {
    header: 'Periode',
    cell: (info) => {
      const value = info.getValue();
      return value ? moment(value).format('LL') : '-';
    }
  }),
  columnHelper.display({
    header: 'Wilayah',
    cell: ({ row }) => {
      const report = row.original.report;
      const area = [
        report?.ward,
        report?.district,
        report?.region,
        report?.province
      ]
        .map((i) => i?.nama)
        .filter(Boolean)
        .join(', ');
      return <Typography>{area || '-'}</Typography>;
    }
  }),
  columnHelper.display({
    header: 'Mengetahui',
    cell: ({ row }) => {
      const person = row.original.report?.leader;
      return (
        <Box>
          <Typography>{`Jabatan : ${person?.position || '-'}`}</Typography>
          <Typography>{`Nama : ${person?.name || '-'}`}</Typography>
          <Typography>{`NIP : ${person?.empId || '-'}`}</Typography>
        </Box>
      );
    }
  }),
  columnHelper.display({
    header: 'Pelapor',
    cell: ({ row }) => {
      const person = row.original.report?.maker;
      return (
        <Box>
          <Typography>{`Jabatan : ${person?.position || '-'}`}</Typography>
          <Typography>{`Nama : ${person?.name || '-'}`}</Typography>
          <Typography>{`NIP : ${person?.empId || '-'}`}</Typography>
        </Box>
      );
    }
  }),
  columnHelper.display({
    header: 'Aksi',

    minWidth: 150,
    cell: (info) => {
      const { onAction, permissions } = callback;
      const data = info.row.original;

      const isAllowed = filterActionButtons('report:delete', permissions);
      return (
        <Fragment>
          {/* <Tooltip title="Download Excel">
            <IconButton size="small">
              <DifferenceIcon color="success" />
            </IconButton>
          </Tooltip> */}
          <Tooltip
            onClick={() => onAction('export', data)}
            title="Download PDF"
          >
            <IconButton size="small">
              <PictureAsPdfIcon color="error" />
            </IconButton>
          </Tooltip>
          {isAllowed && (
            <Tooltip title="Hapus">
              <IconButton onClick={() => onAction('delete', data)} size="small">
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          )}
        </Fragment>
      );
    }
  })
];

export default ColumnHelperReport;
