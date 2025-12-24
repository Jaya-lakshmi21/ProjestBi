import React from 'react';
import { DatePicker, Space } from 'antd';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

interface RangePickerComponentProps {
  onChange?: (dates: any, dateStrings: [string, string]) => void;
  defaultValue?: [dayjs.Dayjs, dayjs.Dayjs];
  dateFormat?: string;
  picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
  className?: string;
}

const RangePickerComponent: React.FC<RangePickerComponentProps> = ({
  onChange,
  defaultValue,
  dateFormat = 'DD/MM/YYYY',
  picker = 'date',
  className = 'w-full',
}) => (
  <Space direction='vertical' size={12} className={className}>
    <RangePicker
      picker={picker}
      format={dateFormat}
      defaultValue={defaultValue}
      id={{
        start: 'startInput',
        end: 'endInput',
      }}
      className={className}
      onChange={onChange}
      onFocus={(_, info) => {
        console.log('Focus:', info.range);
      }}
      onBlur={(_, info) => {
        console.log('Blur:', info.range);
      }}
    />
  </Space>
);
export default RangePickerComponent;
