import { PDFViewer as ReactPDFViewer } from '@react-pdf/renderer';
import Documents from './Documents';
import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import Document2 from './Document2';

const PDFViewer = () => {
  const { invoiceId, meterNo } = useParams();
  console.log('invoiceId--PDFViewer', invoiceId);
  console.log('meterNo--PDFViewer', meterNo);
  const [billData, setBillData] = useState(null);

  useEffect(() => {
    console.log('useEffect');
    const fetchBillData = async () => {
      try {
        console.log('oooooooooooo');
        if (invoiceId && meterNo) {
          console.log('Booooooooooooooo');
          console.log('invoiceId--fetchBillData', invoiceId);
          console.log('meterNo--fetchBillData', meterNo);
          const response = await apiClient.get(`/invoice?id=${invoiceId}`);
          console.log('response--fetchBillData', response);
          const data = response.data;
          console.log(data);
          setBillData(data);
        }
      } catch (error) {
        alert('Error fetching bill data: ' + error);
        console.error('Error fetching bill data:', error);
      }
    };
    fetchBillData();
  }, [invoiceId, meterNo]);

  if (!billData) {
    return <div>Loading...</div>;
  }

  return (
    <ReactPDFViewer
      style={{
        width: '100vw',
        height: '100vh',
        border: 'none',
        margin: 0,
        padding: 0,
      }}
    >
      {/* <Documents billData={billData} invoiceId={invoiceId} /> */}
      <Document2 billData={billData} invoiceId={invoiceId} />
    </ReactPDFViewer>
  );
};

export default PDFViewer;
