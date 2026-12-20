// 导入必要的依赖
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DatePicker, Icon, message } from '@chaoswise/ui';
import moment from 'moment';
import {
  EnumDateFormatType,
  EnumDateFormatRule,
  EnumDateFormatRuleSimple
, EnumDateRange } from '../../../constants';
import styles from './style/date.less';
import { checkType } from '@/utils/T';
import { obtainCurrentLanguageState , eventManager } from '@/utils/T/core/helper';
import { queryRangePieces } from '@/pages/BusinessSetting/ProcessManagement/CreateNew/api/formSet.js';
import { getDateRangePieces, validateDateRange } from '@/pages/BusinessSetting/ProcessManagement/CreateNew/FormDesign/api'
import { formily } from '@chaoswise/ui/formily';

const { useFormEffects, LifeCycleTypes } = formily;


// 生成一个数字范围数组，用于生成时间范围
const _range = (start, end) => {
  if (
    [undefined, null, ''].includes(start) ||
    [undefined, null, ''].includes(end)
  )
    return [];
  const timeRange = [];
  for (let i = start; i <= end - 1; i++) {
    timeRange.push(i);
  }
  return timeRange;
};

const parseNaturalLanguage = (input, isEndTime = false) => {
  if(!input || typeof input !== 'string') return null;

  const now = moment();
  const currentYear = now.year();
  const cleanInput = input.trim().toLowerCase();

  const months = {
    jan: 0, january: 0,
    feb: 1, february: 1,
    mar: 2, march: 2,
    apr: 3, april: 3,
    may: 4,
    jun: 5, june: 5,
    jul: 6, july: 6,
    aug: 7, august: 7,
    sep: 8, september: 8,
    oct: 9, october: 9,
    nov: 10, november: 10,
    dec: 11, decrmber: 11,
  };

  const convertTo24Hour = (hour, ampm) => {
    let h =parseInt(hour);
    const period =ampm.toLowerCase();
    if (period === 'pm' && h !== 12) h += 12;
    if (period === 'am' && h === 12) h =0;
    return h;
  }

  const getDefaultTime = () =>{
    if(isEndTime){
      return {hour: 23, minute: 59, second: 59}
    }
    return {hour: 0, minute: 0, second: 0}
  }

  const calculateTodayStartTime = () =>{
    const now = moment();
    const currentHour =now.hours();

    if(currentHour >=18){
      return moment()
    } else if(currentHour >= 13){
      return moment().hour(18).minute(0).second(0)
    } else {
      return moment().hour(14).minute(0).second(0)
    }
  }

  const createMoment = (year, month, day, hour = null, minute = null, second = null) => {
    const targeDate = moment().year(year).month(month).date(day)
    const isToday = targeDate.isSame(moment(), 'day')

    if(hour === null && minute === null && second === null){
      if(!isEndTime && isToday){
        return calculateTodayStartTime()
      }
      const defaults = getDefaultTime()
      return targeDate.hour(defaults.hour).minute(defaults.minute).second(defaults.second)
    }
    return targeDate
    .hour(hour !== null ? hour : 0)
    .minute(minute !== null ? minute : 0)
    .second(second !== null ? second : 0);
  }

  const monthPattern = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|'+
  'january|february|march|april|june|july|august|september|october|november|december';

  const pattern1 = new RegExp(
    `^(\\d{1,2})\\s+(${monthPattern})\\s+(\\d{4})\\s+(\\d{1,2})(?::(\\d{2}))?(am|pm)$`,
    'i'
  );
  const match1 =cleanInput.match(pattern1);
  if(match1){
    const [, day, month, year, hour, minute= '0', ampm] =match1
    return createMoment(
      parseInt(year),
      months[month.toLowerCase()],
      parseInt(day),
      convertTo24Hour(hour,ampm),
      parseInt(minute),
      0
    )
  }

  const pattern2 = new RegExp(
    `^(\\d{1,2})(?::(\\d{2}))?(am|pm),\\s*(\\d{1,2})\\s+(${monthPattern}),\\s*(\\d{4})$`,
    'i'
  );
  const match2 =cleanInput.match(pattern2);
  if(match2){
    const [, hour, minute= '0',  ampm, day, month, year] =match2
    return createMoment(
      parseInt(year),
      months[month.toLowerCase()],
      parseInt(day),
      convertTo24Hour(hour,ampm),
      parseInt(minute),
      0
    )
  }

  const pattern3 = new RegExp(
    `^(\\d{1,2})\\s+(${monthPattern})\\s+(\\d{1,2})(?::(\\d{2}))?(am|pm)$`,
    'i'
  );
  const match3 =cleanInput.match(pattern3);
  if(match3){
    const [, day, month, hour, minute= '0', ampm] =match3
    return createMoment(
      currentYear,
      months[month.toLowerCase()],
      parseInt(day),
      convertTo24Hour(hour,ampm),
      parseInt(minute),
      0
    )
  }

  const pattern4 = new RegExp(
    `^(\\d{1,2})\\s+(${monthPattern})\\s+(\\d{4})$`,
    'i'
  );
  const match4 =cleanInput.match(pattern4);
  if(match4){
    const [, day, month, year] =match4
    return createMoment(
      parseInt(year),
      months[month.toLowerCase()],
      parseInt(day),
    )
  }

  const pattern4b = new RegExp(
    `^(\\d{1,2})\\s+(${monthPattern})$`,
    'i'
  );
  const match4b =cleanInput.match(pattern4b);
  if(match4b){
    const [, day, month] =match4b
    return createMoment(
      currentYear,
      months[month.toLowerCase()],
      parseInt(day),
    )
  }

  const pattern5 = /^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/;
  const match5 =cleanInput.match(pattern5);
  if(match5){
    const [, year, month, day, hour, minute, second= '0'] =match5
    return createMoment(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
      parseInt(hour),
      parseInt(minute),
      parseInt(second),
    )
  }

  const pattern5b = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
  const match5b =cleanInput.match(pattern5b);
  if(match5b){
    const [, year, month, day] =match5b
    return createMoment(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
    )
  }

  const pattern5c = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const match5c =cleanInput.match(pattern5c);
  if(match5c){
    const [, day, month, year] =match5c
    return createMoment(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
    )
  }

  const pattern5d = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
  const match5d =cleanInput.match(pattern5d);
  if(match5d){
    const [, day, month, year] =match5d
    return createMoment(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
    )
  }

  
  
  const pattern6 = /^(\d{1,2})(?::(\d{2}))?(am|pm)$/i;
  const match6 =cleanInput.match(pattern6);
  if(match6){
    const [, hour, minute = '0', ampm] =match6
    return moment().hour(convertTo24Hour(hour,ampm)).minute(parseInt(minute)).second(0)
  }

  const pattern7 = /^(today|tomorrow)\s+(\d{1,2})(?::(\d{2}))?(am|pm)?$/i;
  const match7 =cleanInput.match(pattern7);
  if(match7){
    const [, dayWord, hour, minute = '0', ampm] =match7
    const dayOffset = dayWord.toLowerCase() === 'tomorrow' ? 1 : 0;
    console.log(dayWord,dayWord.toLowerCase())
    const h = ampm ? convertTo24Hour(hour,ampm) : parseInt(hour)
    return moment().add(dayOffset,'days').hour(h).minute(parseInt(minute)).second(0)
  }

  const pattern8 = /^(today|tomorrow)\s+(am|pm)(\d{1,2})(?::(\d{2}))?$/i;
  const match8 =cleanInput.match(pattern8);
  if(match8){
    const [, dayWord,ampm, hour, minute = '0'] =match8
    const dayOffset = dayWord.toLowerCase() === 'tomorrow' ? 1 : 0;
    const h = ampm ? convertTo24Hour(hour,ampm) : parseInt(hour)
    return moment().add(dayOffset,'days').hour(h).minute(parseInt(minute)).second(0)
  }

  const pattern9 = /^(today|tomorrow)$/i;
  const match9 =cleanInput.match(pattern9);
  if(match9){
    const [, dayWord] =match9
    if(dayWord.toLowerCase() === 'today'){
      if(isEndTime){
        return moment().hour(23).minute(59).second(59)
      }else{
        return calculateTodayStartTime()
      }
    }else{
      const defaults = getDefaultTime()
      return moment().add(1,'days').hour(defaults.hour).minute(defaults.minute).second(defaults.second)
    }
    
  }

  const parsed = moment(input);
  if(parsed.isValid()){
    const inputLowerCase = input.trim().toLowerCase();
    const hasTime = /\d{1,2}:\d{2}/.test(inputLowerCase) ||
                    /am|pm/.test(inputLowerCase) ||
                    /\d{1,2}h/.test(inputLowerCase)
    if(!hasTime) {
      const defaults = getDefaultTime();
      parsed.hour(defaults.hour).minute(defaults.minute).second(defaults.second)
    }
    return parsed;
  }
  return null;
}

// 日期范围选择器组件
const IDate = ({
  value: _value, // 当前值
  onChange: _onChange = () => { }, // 值变化回调
  dateFormat, // 日期格式
  disabled, // 是否禁用
  placeholder, // 占位符
  onBlur, // 失去焦点回调
  suffixIcon, // 后缀图标
  isTableItem, // 是否在表格中
  t, // 表单上下文
  dateRange, // 日期范围限制
  fieldCode, // 字段编码
  serviceTimeIds, // 服务时间ID
  timeSelectRangeType = "ONLY_RANGE", // 时间选择范围类型
  rangeType = 'CUSTOM', // 范围类型
  extendSetting, // 扩展设置
}) => {

  const wrapperRef = useRef(null)
  const inputCacheRef = useRef({start: '', end: ''})
   const handlersRef = useRef({
    processStartInput: null,
    processEndInput: null,
    getDateFormat: null,
    disabledStartDate: null,
    disabledEndDate: null,
    disabledTime: null,
  })

  // 当值为0且为数字类型时，重置为null
  useEffect(() => {
    if (value === 0 && checkType.isNumber(value)) {
      _onChange(null);
      onBlur(null);
    }
  }, [value]);


  const [allowOpen, setAllowOpen] = useState(true)
  const [open, setOpen] = useState(false); // 控制日期选择器弹出框的显示状态
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const mostValuesRef = useRef({ min: undefined, max: undefined }); // 存储最小和最大值的引用
  const [serviceTimeRange, setServiceTimeRange] = useState([]); // 服务时间范围
  const useExtend = rangeType === 'EXTEND' && (extendSetting && Array.isArray(extendSetting) && extendSetting.length > 0) // 是否使用扩展
  let _timeSelectRangeType = timeSelectRangeType
  if (useExtend) _timeSelectRangeType = 'ONLY_RANGE_OUT'
  const modelRef = useRef('start') // 当前选择的日期部分（开始/结束）
  const [rangeValue, setRangeValue] = useState(value) // 当前选择的日期范围值
  const rangeValueRef = useRef(value)
  const [implementationTime, setImplementationTime] = useState(null) // 限制可以选择的日期范围值
  const [limitTimes, setLimitTimes] = useState(null) // Time limit range for Reversion_Time, ScheduledDowntime_Time, ScheduledMaintenance_Time
  // please check it with mr , maybe convert when sync code.
  const { actions: formActions } = t || {};
  const isEcr = t?.orderInfo?.preNum === "rddvrulz" || t?.orderInfo?.formData?.changeType_value === 'ECR'
  const isNormalCR = t?.orderInfo?.preNum === "jvtbicph" && !t?.orderInfo?.formData?.changeType_value === 'ECR'

  const updateRangeValue = useCallback((newValue) => {
    rangeValueRef.current = newValue;
    setRangeValue(newValue)
  })

  useEffect(() => {
    rangeValueRef.current = rangeValue;
  },[rangeValue])

  // 获取服务时间范围
  useEffect(() => {
    if (isBusinessPanel) return
    if (rangeType === 'SERVICETIME') {
      if (
        _timeSelectRangeType &&
        _timeSelectRangeType !== 'ANY' &&
        serviceTimeIds &&
        serviceTimeIds?.length
      ) {
        queryRangePieces(serviceTimeIds).then(res => {
          if (res.code === 100000) {
            setServiceTimeRange(res.data || []);
          }
        });
      }
    }
  }, [_timeSelectRangeType, serviceTimeIds, rangeType]);

  useEffect(() => {
    if (fieldCode === 'Implementation_Time' && !disabled) {
      try {
        if (rangeValue?.[0]) {
          const ele2 = wrapperRef.current.querySelector('.cw-picker-range-separator')
          if (ele2) {
            ele2.onclick = (e) => {
              e.stopPropagation();
            }
          }
          const ele = wrapperRef.current.querySelector('.cw-picker-input input')
          if (ele) {
            ele.readonly = true
            ele.disabled = true
          }
        }
      } catch (e) {
        console.error(e)
      }
    }
  }, [rangeValue, disabled])

  useEffect(() => {
    setTimeout(async () => {
      const formState = await formActions?.getFormState()
      const fieldState = formState?.initialValues?.['ChangeSchedule_StartEndTime']
      if (fieldState?.startDate) {
        if (fieldCode == 'Implementation_Time') {
          let startDate = addOneMinute(fieldState?.startDate)
          setImplementationTime({ startDate: startDate, endDate: fieldState?.endDate })
        }
        // Set time limits for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time
        if (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time')) {
          setLimitTimes({ startDate: fieldState?.startDate, endDate: fieldState?.endDate })
        }
      }
    }, 0);
  }, [])

  // 监听Implementation_Time & Reversion_Time 字段的变化,获取ChangeSchedule_StartEndTime时间限制范围
  useFormEffects(($, _) => {
    $(LifeCycleTypes.ON_FIELD_VALUE_CHANGE, 'ChangeSchedule_StartEndTime').subscribe((fieldState) => {
      if (fieldState?.value?.startDate) {
        if (fieldCode == 'Implementation_Time') {
          let startDate = addOneMinute(fieldState?.value?.startDate)
          setImplementationTime({ startDate: startDate, endDate: fieldState?.value?.endDate })
        }
        // Update time limits for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time
        if (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time')) {
          setLimitTimes({ startDate: fieldState?.value?.startDate, endDate: fieldState?.value?.endDate })
        }
      } else {
        if (fieldCode == 'Implementation_Time') {
          setImplementationTime(null)
        }
        // Clear time limits for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time
        if (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time')) {
          setLimitTimes(null)
        }
      }
    })
  });

  const addOneMinute = (testdate) => {
    const oneMinuteInMilliseconds = 60 * 1000;
    return testdate + oneMinuteInMilliseconds;;
  }


  // 处理日期值转换
  const handelVal = (val) => {
    // For ScheduledDowntime_Time and ScheduledMaintenance_Time, always preserve seconds
    if (val && (fieldCode === 'ScheduledDowntime_Time' || fieldCode === 'ScheduledMaintenance_Time')) {
      const _dateString = val?.format('YYYY-MM-DD HH:mm:ss');
      const _val = moment(_dateString).valueOf();
      return _val;
    }
    const _dateString = val
      ? [
        EnumDateFormatType.yearMonthDayHoursMinutes,
        EnumDateFormatType.all
      ].includes(dateFormat) &&
        dateFormat === EnumDateFormatType.yearMonthDayHoursMinutes
        ? val?.format('YYYY-MM-DD HH:mm')
        : val?.format('YYYY-MM-DD HH:mm:ss')
      : val;
    const _val = moment(_dateString).valueOf();
    const timeStamp = val
      ? dateFormat === EnumDateFormatType.yearMonthDay
        ? val.startOf('day').valueOf()
        : _val
      : null;
    return timeStamp
  }

  // 判断 [startDate, endDate] 是否在 [start, end] 范围内
  const isDateRangeWithinBounds = (oldVal, newVal) => {
    return oldVal.startDate >= newVal.startDate && oldVal.endDate <= newVal.endDate;
  }

  // 
  const resetFieldValue = async (fieldKey, val, type) => {
    const { startDate, endDate } = val || {};
    // ChangeSchedule_StartEndTime的开始时间即为Implementation_Time的开始时间
    if (fieldKey === 'Implementation_Time') {
      const implementTime = await formActions.getFieldValue('Implementation_Time')
      if (implementTime?.endDate) {
        let eDate = implementTime.endDate
        if (eDate > endDate || eDate < startDate) {
          eDate = null
        }
        t?.actions?.setFieldValue('Implementation_Time', { startDate, endDate: eDate });
      } else {
        t?.actions?.setFieldValue('Implementation_Time', { startDate, endDate: null });
      }
    } else if (fieldKey === 'Reversion_Time') {
      const chagneScheduleValueRange = await formActions.getFieldValue('ChangeSchedule_StartEndTime')
      const implementValueRange = await formActions.getFieldValue('Implementation_Time')
      const reversionValue = await formActions.getFieldValue('Reversion_Time')
      if (type == 'ChangeSchedule_StartEndTime') {
        if ((startDate > reversionValue?.startDate || startDate > implementValueRange?.startDate) || (endDate < reversionValue?.endDate || endDate < implementValueRange?.endDate)) {
          t?.actions?.setFieldValue('Implementation_Time', { startDate, endDate: null });
          t?.actions?.setFieldValue('Reversion_Time', null);
        }
      } else if (type == 'Implementation_Time') {
        if (endDate) {
          const reversion = {
            startDate: endDate,
            endDate: chagneScheduleValueRange?.endDate
          }
          t?.actions?.setFieldValue('Reversion_Time', reversion);
        }
      }
    }
    // 只设置值字段不会重新渲染的，所以我们给字段随便设置一个属性让它再次渲染
    formActions.setFieldState(fieldKey, state => {
      state.__radKey = Math.random().toString(32).substring(2, 16)
    })
  }

  // 在这里处理字段联动
  const dealWithChangeTime = async (val) => {
    // 修改ChangeScheduleStartEndTime的同时要联动修改Implementation_Time和Reversion_time的值
    if (fieldCode === 'ChangeSchedule_StartEndTime') {
      if (!val?.startDate && !val?.endDate) {
        // 清空这俩字段的值
        t?.actions?.setFieldValue('Reversion_Time', null)
        t?.actions?.setFieldValue('Implementation_Time', null)
      } else {
        // 然后就要看Implementation_Time和Reversion_Time选择的时间是否在ChangeSchedule_StartEndTime的时间范围内
        await resetFieldValue('Implementation_Time', val, 'ChangeSchedule_StartEndTime')
        await resetFieldValue('Reversion_Time', val, 'ChangeSchedule_StartEndTime')
      }
    } else if (fieldCode === 'Implementation_Time') {
      // 当修改了Implementation_Time的值，我们要给Reversion_time字段自动赋值
      await resetFieldValue('Reversion_Time', val, 'Implementation_Time')
    }
  }
  
  const checkDateTimeIsValid = (current, partical) => {
    if (!moment.isMoment(current)) return false
    if (!current) return false
    const isDateDisabled = partical === 'start' ? disabledStartDate(current) : disabledEndDate(current)
    if (isDateDisabled) return false
    const disabledTimes = disabledTime(current, partical)
    if (disabledTimes) {
      const disabledHours = disabledTimes.disabledHours()
      if (disabledHours?.includes(current.hour())) return false
      const disabledMinutes = disabledTimes.disabledMinutes(current.hour())
      if (disabledMinutes?.includes(current.minute())) return false
    }
    return true
  }

  // 处理日期范围变化
  const handleChange = async val => {
    // Preserve seconds: if DatePicker panel selection resets seconds to 0, restore previous seconds
    if (fieldCode === 'ScheduledDowntime_Time' || fieldCode === 'ScheduledMaintenance_Time') {
      // Boundary seconds optimization: Ensure seconds never exceed the range when year, month, day, hour, and minute are the same.
      if (limitTimes) {
        const startMoment = moment(limitTimes.startDate);
        const endMoment = moment(limitTimes.endDate);
        if (val?.[0] && val[0].isSame(startMoment, 'minute')) {
          val[0] = val[0].clone().second(59).millisecond(999);
        }
        if (val?.[1] && val[1].isSame(endMoment, 'minute')) {
          val[1] = val[1].clone().second(0).millisecond(0);
        }
      }
    }

    if (fieldCode == 'Implementation_Time') {
      console.log(!val,'Implementation_TimeImplementation_TimeImplementation_Time')
      if (!val) {
        setAllowOpen(false)
        setTimeout(() => {
          setAllowOpen(true)
        }, 0);
      }
      const changeScheduleValue = await t.actions.getFieldValue('ChangeSchedule_StartEndTime')
      val = [changeScheduleValue?.startDate ? moment(changeScheduleValue.startDate) : null, val?.[1]]
    }
    // Reversion_Time 结束时间&开始时间可以相同
    if (fieldCode !== 'Reversion_Time') {
      if (val?.[0]?.isSame(val?.[1])) {
        val[1] = null
      }
    }
    // 检查是否可选
    if (val?.[0] && !checkDateTimeIsValid(val[0], 'start')) {
      val[0] = null
    }
    if (val?.[1] && !checkDateTimeIsValid(val[1], 'end')) {
      val[1] = null
    }
    if (!val) {
      setRangeValue(null);
      if (fieldCode == 'ChangeSchedule_StartEndTime') {
        // 清空这俩字段的值
        t?.actions?.setFieldValue('Reversion_Time', null)
        t?.actions?.setFieldValue('Implementation_Time', null)
      }
      _onChange(null);
      onBlur && onBlur(null);
      return;
    }
    const [start, end] = val;
    let value = { startDate: handelVal(start), endDate: handelVal(end) }
    let _val = [start, end]
    if (value.startDate && value.endDate) {
      // 不要这样写啊，这样很奇怪
      // 模板创建的工单，这个时间可能已经小于当前时间了，用户重新选择时间的时候会发现开始时间跑到结束时间了都提bug了啊
      // if (value.startDate > value.endDate) {
      //   value = { startDate: handelVal(end), endDate: handelVal(start) }
      //   _val = [end, start]
      // }
      // 我们直接改成结束时间大于开始时间则清空结束时间
      if (value.startDate > value.endDate) {
        value.endDate = null
        _val[1] = null
      }
    }
    setRangeValue(_val);
    await dealWithChangeTime(value)

    // Force trigger field linkage for ChangeSchedule_StartEndTime field
    // Even when reverting to original value, API validation is still required
    // Set forceTrigger flag before calling _onChange
    if (fieldCode === 'ChangeSchedule_StartEndTime' && t?.actions) {
      await t.actions.setFieldState(fieldCode, state => {
        state.forceTrigger = true;
      });
    }

    _onChange(value);
    onBlur && onBlur(value);

    // Reset forceTrigger flag to ensure it only applies to current change
    if (fieldCode === 'ChangeSchedule_StartEndTime' && t?.actions) {
      setTimeout(() => {
        t.actions.setFieldState(fieldCode, state => {
          state.forceTrigger = false;
        });
      }, 100);
    }
    // 如果使用扩展，验证日期范围
    if (useExtend) {
      if (val) {
        t?.actions?.getFormState(state => {
          const formData = { ...(state.values || {}), ...(t.baseActions.getBaseValue() || {}) }
          console.log(formData, '===============formdata===')
          validateDateRange({
            formId: t.orderInfo.formId,
            formData,
            fieldCode,
            extendClassId: extendSetting[0].id,
          }).then(res => {
            if (!res.data) return
            if (res.data.correct === true) {
              // 验证成功，显示成功提示
              t.actions.setFieldState(fieldCode, state => {
                state.errors = []
                const successHint = {
                  hintType: 'custom',
                  hintContent: `<span style="color: #72c240;"}>${res.data.message}</span>`
                }
                if (state.props['x-props'].fieldHint && Array.isArray(state.props['x-props'].fieldHint)) {
                  const hint4Index = state.props['x-props'].fieldHint.findIndex(i => i.hintType === 'custom')
                  if (hint4Index > -1) {
                    state.props['x-props'].fieldHint[hint4Index] = successHint
                  } else {
                    state.props['x-props'].fieldHint.push(successHint)
                  }
                }
              })
            } else {
              // 验证失败，显示错误信息
              t.actions.setFieldState(fieldCode, state => {
                state.errors = [res.data.message]
                if (state.props['x-props'].fieldHint && Array.isArray(state.props['x-props'].fieldHint)) {
                  const hint4Index = state.props['x-props'].fieldHint.findIndex(i => i.hintType === 'custom')
                  if (hint4Index > -1) {
                    state.props['x-props'].fieldHint.splice(hint4Index, 1)
                  }
                }
              })
            }
          })
        })
      } else {
        // 清除自定义提示
        t.actions.setFieldState(fieldCode, state => {
          if (state.props['x-props'].fieldHint && Array.isArray(state.props['x-props'].fieldHint)) {
            const hint4Index = state.props['x-props'].fieldHint.findIndex(i => i.hintType === 'custom')
            if (hint4Index > -1) {
              state.props['x-props'].fieldHint.splice(hint4Index, 1)
            }
          }
        })
      }
    }
  };

  const { isBusinessPanel, getPopupContainer, formLayout } = t || {};
  const _suffixIcon = suffixIcon || <Icon type="calendar" />;
  // 设置日期格式
  let _dateFormat =
    EnumDateFormatType.yearMonthDay === dateFormat
      ? EnumDateFormatRule.yearMonthDay
      : EnumDateFormatType.yearMonthDayHoursMinutes === dateFormat
        ? EnumDateFormatRule.yearMonthDayHoursMinutes
        : EnumDateFormatRule.all;


  const processStartInput = useCallback(() => {
    const inputValue = inputCacheRef.current.start;
    const dateFormat = handlersRef.current.getDateFormat?.() || _dateFormat;

    if(!inputValue || !inputValue.trim()) return;

    let parsedDate = moment(inputValue, dateFormat, true);
    if(!parsedDate.isValid()){
      parsedDate = parseNaturalLanguage(inputValue, false);
    }

    if(parsedDate && parsedDate.isValid()){
      if (handlersRef.current.disabledStartDate?.(parsedDate)) {
        message.warning('Selected start date is not available')
        inputCacheRef.current.start = '';
        setRangeValue([null, rangeValueRef.current?.[1]]);
        return;
      }
      const disabledTimes = handlersRef.current.disabledTime?.(parsedDate, 'start');
      if (disabledTimes) {
        const disabledHours = disabledTimes.disabledHours?.();
        if (disabledHours?.includes(parsedDate.hour())) {
          message.warning('Selected start time is not available')
          inputCacheRef.current.start = '';
          setRangeValue([null, rangeValueRef.current?.[1]]);
          return;
        }
        const disabledMinutes = disabledTimes.disabledMinutes?.(parsedDate.hour());
        if (disabledMinutes?.includes(parsedDate.minute())) {
          message.warning('Selected start time is not available')
          inputCacheRef.current.start = '';
          setRangeValue([null, rangeValueRef.current?.[1]]);
          return;
        }
      }
      const currentRangeValue = rangeValueRef.current;
      const newRangeValue = [parsedDate, currentRangeValue?.[1]];
      if(newRangeValue[1] && parsedDate.isAfter(newRangeValue[1])){
        newRangeValue[1] = null;
      }
      setRangeValue(newRangeValue);
      handleChange(newRangeValue);
      inputCacheRef.current.start = '';
      setStartOpen(false);
    } else {
      message.warning('Invalid start time format')
      inputCacheRef.current.start = '';
    }
  }, []);

  const processEndInput = useCallback(() => {
    const inputValue = inputCacheRef.current.end;
    const dateFormat = handlersRef.current.getDateFormat?.() || _dateFormat;

    if(!inputValue || !inputValue.trim()) return;

    if(!moment(inputValue, dateFormat, true).isValid()){
      const parsedDate = parseNaturalLanguage(inputValue, true);

      if(parsedDate && parsedDate.isValid()){
        if (handlersRef.current.disabledEndDate?.(parsedDate)) {
          message.warning('Selected end date is not available')
          inputCacheRef.current.end = '';
          return;
        }
        let finalDate = parsedDate;
        const inputLowerCase = inputValue.trim().toLowerCase();
        const hasTime = /\d{1,2}:\d{2}/.test(inputLowerCase) ||
                        /am|pm/.test(inputLowerCase) ||
                        /\d{1,2}h/.test(inputLowerCase);
        if (!hasTime && handlersRef.current.isLastSelectableEndDay?.(parsedDate)) {
          const disabledTimes = handlersRef.current.disabledTime?.(parsedDate, 'end');
          if (disabledTimes && disabledTimes.disabledHours) {
            try {
              const disabledHours = disabledTimes.disabledHours();
              const lastHour = getLastAvailableHour(disabledHours);
              if (lastHour !== undefined) {
                const disabledMinutes = disabledTimes.disabledMinutes(lastHour);
                const lastMinute = getLastAvailableMAndS(disabledMinutes) ?? 59;
                finalDate = parsedDate.clone().hours(lastHour).minutes(lastMinute).seconds(59);
              }
            } catch (error) {
              console.error('Error in processEndInput disabledTimes handling:', error);
            }
          }
        } else if (hasTime) {
          const disabledTimes = handlersRef.current.disabledTime?.(parsedDate, 'end');
          if (disabledTimes) {
            const disabledHours = disabledTimes.disabledHours?.();
            if (disabledHours?.includes(parsedDate.hour())) {
              message.warning('Selected end time is not available')
              inputCacheRef.current.end = '';
              return;
            }
            const disabledMinutes = disabledTimes.disabledMinutes?.(parsedDate.hour());
            if (disabledMinutes?.includes(parsedDate.minute())) {
              message.warning('Selected end time is not available')
              inputCacheRef.current.end = '';
              return;
            }
          }
        }
        const currentRangeValue = rangeValueRef.current;
        const newRangeValue = [currentRangeValue?.[0], finalDate];
        if(currentRangeValue?.[0] && finalDate.isBefore(currentRangeValue[0])){
          message.warning('End time cannot be earlier than start time')
          inputCacheRef.current.end = '';
          return
        }
        setRangeValue(newRangeValue);
        handleChange(newRangeValue);
        inputCacheRef.current.end = '';
        setStartOpen(false);
      } else {
        message.warning('Invalid end time format')
        inputCacheRef.current.end ='';
      }
    }
  }, []);

  useEffect(() => {
    handlersRef.current.getDateFormat = () => _dateFormat;
    handlersRef.current.disabledStartDate = disabledStartDate;
    handlersRef.current.disabledEndDate = disabledEndDate;
    handlersRef.current.disabledTime = disabledTime;
    handlersRef.current.isLastSelectableEndDay = isLastSelectableEndDay;
  });

  useEffect(() => {
    if(!wrapperRef.current) return;

    const handleInput = (e) => {
      const target = e.target;
      const inputValue = target.value;
      const pickerContainers = wrapperRef.current?.querySelectorAll('.cw-picker')
      if(!pickerContainers) return;

      let isStartInput = false;
      let isEndInput = false;

      pickerContainers.forEach((container, index) => {
        if(container.contains(target)){
          if(index === 0) isStartInput = true;
          if(index === 1) isEndInput = true;
        }
      })

      const dateFormat = handlersRef.current.getDateFormat?.();
      if(isStartInput){
        inputCacheRef.current.start = inputValue;
        let parsedDate = moment(inputValue, dateFormat, true);
        if(!parsedDate.isValid()){
          parsedDate = parseNaturalLanguage(inputValue, false);
        }
        if(parsedDate && parsedDate.isValid()){
          if (handlersRef.current.disabledStartDate?.(parsedDate)) {
            return;
          }
          const disabledTimes = handlersRef.current.disabledTime?.(parsedDate, 'start');
          if (disabledTimes) {
            const disabledHours = disabledTimes.disabledHours?.();
            if (disabledHours?.includes(parsedDate.hour())) {
              return;
            }
            const disabledMinutes = disabledTimes.disabledMinutes?.(parsedDate.hour());
            if (disabledMinutes?.includes(parsedDate.minute())) {
              return;
            }
          }
        }
      }else if (isEndInput){
        inputCacheRef.current.end = inputValue;
      }
    }
    

    const handleBlur = (e) => {
      const target = e.target;
      if (target.tagName !== 'INPUT') return;
     
      const pickerContainers = wrapperRef.current?.querySelectorAll('.cw-picker')
      if(!pickerContainers) return;

      let isStartInput = false;
      let isEndInput = false;

      pickerContainers.forEach((container, index) => {
        if(container.contains(target)){
          if(index === 0) isStartInput = true;
          if(index === 1) isEndInput = true;
        }
      })

      if(isStartInput){
        inputCacheRef.current.start = target.value;
        processStartInput();
      } else if (isEndInput) {
        inputCacheRef.current.end = target.value;
        processEndInput();
      }
    }

    const handleKeyDown = (e) => {
      if(e.key === 'Enter'){
        e.preventDefault();
        const target = e.target;
        if (target.tagName !== 'INPUT') return;
       
        const pickerContainers = wrapperRef.current?.querySelectorAll('.cw-picker')
        if(!pickerContainers) return;

        let isStartInput = false;
        let isEndInput = false;

        pickerContainers.forEach((container, index) => {
          if(container.contains(target)){
            if(index === 0) isStartInput = true;
            if(index === 1) isEndInput = true;
          }
        })

        if(isStartInput){
          inputCacheRef.current.start = target.value;
          processStartInput();
        } else if (isEndInput) {
          inputCacheRef.current.end = target.value;
          processEndInput();
        }
      }
    }

    const wrapper = wrapperRef.current;
    wrapper.addEventListener('input', handleInput, true);
    wrapper.addEventListener('blur', handleBlur, true);
    wrapper.addEventListener('keydown', handleKeyDown, true);

    return () => {
      if (wrapperRef.current){
        wrapperRef.current.removeEventListener('input', handleInput, true);
        wrapperRef.current.removeEventListener('blur', handleBlur, true);
        wrapperRef.current.removeEventListener('keydown', handleKeyDown, true);
      }
    }

  }, [])

  // 禁用日期处理函数
  const _disabledDate = useCallback(
    current => {
      try {
        if (_timeSelectRangeType === 'ANY') return false;
        if (isEcr && fieldCode === 'ChangeSchedule_StartEndTime') {
          if (rangeValue?.[0] && modelRef.current === 'end') {
            const startDate = moment(rangeValue[0]).startOf('day');
            const maxDate = moment(startDate).add(3, 'days').endOf('day');
            return current < startDate || current > maxDate;
          }
          if (rangeValue?.[1] && modelRef.current === 'start') {
            const endDate = moment(rangeValue[1]);
            const minStartDate = moment(endDate).subtract(3, 'days').startOf('day');
            const actualMinDate = minStartDate.isBefore(today) ? today : minStartDate;
            return current < actualMinDate || current > endDate;
          }
          return false;
        }
        // 添加7天限制逻辑
        if (fieldCode === 'ChangeSchedule_StartEndTime') {
          if (rangeValue?.[0] && modelRef.current === 'end') {
            // 如果已选择开始时间，限制结束时间不能超过开始时间7天
            const startDate = moment(rangeValue[0]);
            const maxEndDate = moment(startDate).add(7, 'days');
            if (serviceTimeRange && serviceTimeRange?.length) {
              const isInServiceTime = serviceTimeRange.some(i => {
                const pieceBegin = moment(i.begin);
                const pieceEnd = moment(i.end);
                if (current.format('YYYY-MM-DD') !== pieceBegin.format('YYYY-MM-DD') &&
                  current.format('YYYY-MM-DD') !== pieceEnd.format('YYYY-MM-DD') &&
                  current.isBetween(pieceBegin, pieceEnd, 'day', '[]')) {
                  return true;
                }
              })
              if (isInServiceTime) {
                return true;
              }
            }
            // 如果是同一天，让时间选择器来处理
            if (current.format('YYYY-MM-DD') === maxEndDate.format('YYYY-MM-DD')) {
              return false;
            }
            if (current.isAfter(maxEndDate)) {
              return true;
            }
          }
          if (rangeValue?.[1] && modelRef.current === 'start') {
            // 如果已选择结束时间，限制开始时间不能早于结束时间7天前
            const today = moment().startOf('day');
            const endDate = moment(rangeValue[1]);
            const calculatedMinStartDate = moment(endDate).subtract(7, 'days');
            const minStartDate = calculatedMinStartDate.isBefore(today) ? today : calculatedMinStartDate;
            if (current.isBefore(minStartDate)) {
              return true;
            }
          }
        }
        if (rangeType === 'CUSTOM') {
          if (dateRange) {
            const { dateMaxLimit, dateMinLimit } = dateRange;
            const _dateRange = [];
            // 处理最小日期限制
            if (dateMinLimit) {
              const { addon, key, days, id } = dateMinLimit;
              if (addon === 'before') {
                if (key === 'today_before') {
                  const _startDate = moment().subtract(days, 'day');
                  _dateRange[0] = _startDate.startOf('day');
                }
              } else if (!addon && key === 'today') {
                const _startDate = moment();
                _dateRange[0] = _startDate.startOf('day');
              } else if (addon === 'after') {
                if (key === 'today_after') {
                  const _startDate = moment().add(days, 'day');
                  _dateRange[0] = _startDate.startOf('day');
                }
              } else if (addon === EnumDateRange.thisWeek) {
                if (key === EnumDateRange.thisWeek) {
                  if (obtainCurrentLanguageState() === 'en') {
                    _dateRange[0] = moment()
                      .startOf('week')
                      .add(1, 'day');
                  } else {
                    _dateRange[
                      _timeSelectRangeType === 'ONLY_RANGE' ? 0 : 1
                    ] = moment().startOf('week');
                  }
                }
              } else if (addon === EnumDateRange.thisMonth) {
                if (key === EnumDateRange.thisMonth) {
                  _dateRange[0] = moment().startOf('month');
                }
              } else if (addon === EnumDateRange.thisYear) {
                if (key === EnumDateRange.thisYear) {
                  _dateRange[0] = moment().startOf('year');
                }
              } else {
                if (!addon) {
                  // 自定义时间
                  if (key === 'defined' && dateMinLimit?.defined) {
                    _dateRange[0] = moment(mostValuesRef.current.min).startOf('day');
                  } else {
                    let _startDate = mostValuesRef.current.min;
                    if (_startDate) {
                      _dateRange[0] = moment(_startDate).startOf('day');
                    }
                  }
                }
              }
            }
            // 处理最大日期限制
            if (dateMaxLimit) {
              const { addon, key, days, id } = dateMaxLimit;
              if (addon === 'before') {
                if (key === 'today_before') {
                  const _endDate = moment().subtract(days, 'day');
                  _dateRange[1] = _endDate.endOf('day');
                }
              } else if (!addon && key === 'today') {
                const _endDate = moment();
                _dateRange[1] = _endDate.endOf('day');
              } else if (addon === 'after') {
                if (key === 'today_after') {
                  const _endDate = moment().add(days, 'day');
                  _dateRange[1] = _endDate.endOf('day');
                }
              } else if (addon === EnumDateRange.thisWeek) {
                if (key === EnumDateRange.thisWeek) {
                  if (obtainCurrentLanguageState() === 'en') {
                    _dateRange[1] = moment()
                      .endOf('week')
                      .add(1, 'day');
                  } else {
                    _dateRange[1] = moment().endOf('week');
                  }
                }
              } else if (addon === EnumDateRange.thisMonth) {
                if (key === EnumDateRange.thisMonth) {
                  _dateRange[1] = moment().endOf('month');
                }
              } else if (addon === EnumDateRange.thisYear) {
                if (key === EnumDateRange.thisYear) {
                  _dateRange[1] = moment().endOf('year');
                }
              } else {
                if (!addon) {
                  // 自定义时间
                  if (key === EnumDateRange.defined && dateMaxLimit?.defined) {
                    _dateRange[1] = moment(mostValuesRef.current.max).endOf('day');
                  } else {
                    let _endDate = mostValuesRef.current.max;
                    if (_endDate) {
                      _dateRange[1] = moment(_endDate).endOf('day');
                    }
                  }
                }
              }
            }
            // 根据日期范围判断是否禁用
            if (_dateRange[0] && !_dateRange[1]) {
              return current < _dateRange[0];
            } else if (_dateRange[1] && !_dateRange[0]) {
              return current > _dateRange[1];
            } else if (_dateRange[0] && _dateRange[1]) {
              return !(current >= _dateRange[0] && current <= _dateRange[1])
            } else {
              return false;
            }
          } else {
            return false;
          }
        } else {
          if (serviceTimeRange && serviceTimeRange?.length) {
            const _dateRanges = serviceTimeRange.map(i => ({
              begin: moment(i.begin),
              end: moment(i.end)
            }));
            if (_timeSelectRangeType === 'ONLY_RANGE') {
              return !_dateRanges.some(
                i =>
                  i.begin.startOf('day') <= current &&
                  i.end.endOf('day') >= current
              );
            } else {
              let result = calcServiceTime(serviceTimeRange, current);
              if (result) {
                return result.disabledHours().length === 24;
              }
              return false;
            }
          } else {
            return false;
          }
        }
      } catch (error) {
        console.error(error)
      }
    },
    [rangeType, serviceTimeRange, _timeSelectRangeType, rangeValue, modelRef.current, isEcr]
  );
  const disabledDateSchedule = useCallback(
    current => {
      try {
        if (_timeSelectRangeType === 'ANY' || fieldCode !== 'scheduleTime') return false;
        const today = moment().startOf('day');
        const isSelectingStart = modelRef.current === 'start';
        const isSelectingEnd = modelRef.current === 'end';

        if (current.isBefore(today, 'day')) {
          return true;
        }
        if (isSelectingStart && rangeValue?.[1]) {
          const endDate = moment(rangeValue[1]);
          const calculatedMinStartDate = moment(endDate).subtract(7, 'days');
          const minStartDate = calculatedMinStartDate.isBefore(today) ? today : calculatedMinStartDate;
          if (current.isBefore(minStartDate, 'day')) {
            return true;
          }
        }
        
        if (isSelectingEnd && rangeValue?.[0]) {
          const startDate = moment(rangeValue[0]);
          const maxEndDate = moment(startDate).add(7, 'days');
          if (current.isBefore(startDate, 'day') || current.isAfter(maxEndDate, 'day')) {
            return true;
          }
        }
        return false;
      } catch (error) {
        console.error(error)
        return false;
      }
    },
    [rangeType, rangeValue, modelRef.current]
  );

  // 检查两个日期时间是否相同
  const isValidSameDateTime = (current, target, type = 'date') => {
    const _format = type === 'date' ? 'YYYY-MM-DD' : 'HH:mm:ss';
    const currentDate = current.format(_format);
    const targetDate = target.format(_format);
    if (['hours', 'minutes', 'seconds'].includes(type)) {
      const _currentTimeArr = currentDate.split(':');
      const _targetimeArr = targetDate.split(':');
      switch (type) {
        case 'hours':
          return _currentTimeArr[0] === _targetimeArr[0];
        case 'minutes':
          return _currentTimeArr[1] === _targetimeArr[1];
        case 'seconds':
          return _currentTimeArr[2] === _targetimeArr[2];
      }
    } else {
      return currentDate === targetDate;
    }
  };

  // 计算服务时间
  const calcServiceTime = (serviceTimeRangeTemp, date) => {
    try {
      const totalHours = _range(0, 24);
      const totalMinutes = _range(0, 60);
      const totalSeconds = _range(0, 60);
      const tempDate = moment(date);
      const _dateRanges = serviceTimeRangeTemp.map(i => ({
        begin: moment(i.begin),
        end: moment(i.end)
      }));
      // 过滤出同一天的时间范围
      const sameDateRanges = _dateRanges
        .filter(i => {
          const isValid =
            moment(i.begin).startOf('day') <= moment(tempDate).startOf('day') &&
            moment(i.end).endOf('day') >= moment(tempDate).endOf('day');
          return isValid;
        })
        .map(i => {
          let beginTmp = moment(i.begin);
          let endTmp = moment(i.end);
          if (moment(i.end).endOf('day') > moment(tempDate).endOf('day')) {
            endTmp = moment(tempDate).endOf('day');
          }
          if (moment(i.begin).startOf('day') < moment(tempDate).startOf('day')) {
            beginTmp = moment(tempDate).startOf('day');
          }
          return {
            begin: beginTmp,
            end: endTmp
          };
        });
      if (sameDateRanges && sameDateRanges.length !== 0) {
        let hours = [];
        // 计算可用的小时范围
        if (_timeSelectRangeType === 'ONLY_RANGE_OUT') {
          for (let index = 0; index < sameDateRanges.length; index++) {
            const sameDateRangeItem = sameDateRanges[index];
            if (index === 0 && sameDateRangeItem.begin.hours() !== 0) {
              hours = hours.concat(
                _range(
                  moment(sameDateRangeItem.begin)
                    .startOf('day')
                    .hours(),
                  moment(sameDateRangeItem.begin)
                    .subtract(1, 'seconds')
                    .hours() + 1
                )
              );
            }
            if (index != sameDateRanges.length - 1) {
              hours = hours.concat(
                _range(
                  moment(sameDateRangeItem.end).add(1, 'seconds').hours(),
                  moment(sameDateRanges[index + 1].begin)
                    .subtract(1, 'seconds')
                    .hours() + 1
                )
              );
            } else if (
              sameDateRangeItem.end.format('HH:mm:ss') != '23:59:59'
            ) {
              hours = hours.concat(
                _range(
                  moment(sameDateRangeItem.end).hours(),
                  moment(sameDateRangeItem.end)
                    .endOf('day')
                    .hours() + 1
                )
              );
            }
            if (sameDateRangeItem.begin.hours() == 0 && sameDateRangeItem.begin.minutes() != 0) {
              hours.push(0)
            }
          }
        } else {
          for (let index = 0; index < sameDateRanges.length; index++) {
            const sameDateRangeItem = sameDateRanges[index];
            hours = hours.concat(
              _range(
                moment(sameDateRangeItem.begin)
                  .hours(),
                moment(sameDateRangeItem.end)
                  .hours() + 1
              )
            );
          }
        }
        return {
          // 返回禁用的小时
          disabledHours: () => {
            return totalHours.filter(i => !hours.includes(i));
          },
          // 返回禁用的分钟
          disabledMinutes: selectedHour => {
            if (selectedHour === -1) {
              return [];
            }
            let sameHourRanges = sameDateRanges
              .filter(i => {
                return (
                  moment(i.begin).startOf('hour') <=
                  moment(tempDate).hours(selectedHour).startOf('hour') &&
                  moment(i.end).endOf('hour') >= moment(tempDate).hours(selectedHour).endOf('hour')
                );
              })
              .map(i => {
                let beginTmp = moment(i.begin);
                let endTmp = moment(i.end);
                if (moment(i.end).endOf('hour') > moment(tempDate).hours(selectedHour).endOf('hour')) {
                  endTmp = moment(tempDate).hours(selectedHour).endOf('hour');
                }



                if (moment(i.begin).startOf('hour') < moment(tempDate).hours(selectedHour).startOf('hour')) {
                  beginTmp = moment(tempDate).hours(selectedHour).startOf('hour');
                }
                return {
                  begin: beginTmp,
                  end: endTmp
                };
              });
            if (sameHourRanges && sameHourRanges.length !== 0) {
              if (
                sameHourRanges[0].begin.hours() !== selectedHour
              ) {
                sameHourRanges[0].begin = moment(tempDate).hours(selectedHour).startOf('hour');
              }
              if (
                sameHourRanges[sameHourRanges.length - 1].end.hours() !== selectedHour
              ) {
                sameHourRanges[sameHourRanges.length - 1].end = moment(
                  tempDate
                ).hours(selectedHour).endOf('hour');
              }



              let minutes = [];
              if (_timeSelectRangeType === 'ONLY_RANGE_OUT') {
                for (let index = 0; index < sameHourRanges.length; index++) {
                  const sameHourRangeItem = sameHourRanges[index];
                  if (index === 0 && sameHourRangeItem.begin.minutes() !== 0) {
                    minutes = minutes.concat(
                      _range(
                        moment(sameHourRangeItem.begin)
                          .startOf('hour')
                          .minutes(),
                        moment(sameHourRangeItem.begin)
                          .subtract(1, 'seconds')
                          .minutes() + 1
                      )
                    );
                  }
                  if (index != sameHourRanges.length - 1) {
                    minutes = minutes.concat(
                      _range(
                        moment(sameHourRangeItem.end).add(1, 'seconds').minutes(),
                        moment(sameHourRanges[index + 1].begin)
                          .subtract(1, 'seconds')
                          .minutes() + 1
                      )
                    );
                  } else if (
                    sameHourRangeItem.end.seconds() !== 59
                  ) {
                    minutes = minutes.concat(
                      _range(
                        moment(sameHourRangeItem.end).minutes(),
                        moment(sameHourRangeItem.end)
                          .endOf('hour')
                          .minutes() + 1
                      )
                    );
                  }
                }
              } else {
                for (let index = 0; index < sameHourRanges.length; index++) {
                  const sameHourRangeItem = sameHourRanges[index];
                  minutes = minutes.concat(
                    _range(
                      moment(sameHourRangeItem.begin)
                        .minutes(),
                      moment(sameHourRangeItem.end)
                        .minutes() + 1
                    )
                  );
                }
              }
              return totalMinutes.filter(i => !minutes.includes(i));
            }
            return [];
          },
          // 返回禁用的秒数
          disabledSeconds: (selectedHour, selectedMinute) => {
            if (selectedHour == -1 || selectedMinute == -1) {
              return [];
            }
            let sameHourRanges = sameDateRanges
              .filter(i => {
                return (
                  moment(i.begin).startOf('hour') <=
                  moment(tempDate).hours(selectedHour).startOf('hour') &&
                  moment(i.end).endOf('hour') >= moment(tempDate).hours(selectedHour).endOf('hour')
                );
              })
              .map(i => {
                let beginTmp = moment(i.begin);
                let endTmp = moment(i.end);
                if (moment(i.end).endOf('hour') > moment(tempDate).hours(selectedHour).endOf('hour')) {
                  endTmp = moment(tempDate).hours(selectedHour).endOf('hour');
                }



                if (moment(i.begin).startOf('hour') < moment(tempDate).hours(selectedHour).startOf('hour')) {
                  beginTmp = moment(tempDate).hours(selectedHour).startOf('hour');
                }



                return {
                  begin: beginTmp,
                  end: endTmp
                };
              });
            let sameMinuteRanges = sameHourRanges
              .filter(i => {
                return (
                  moment(i.begin).startOf('minute') <=
                  moment(tempDate).startOf('minute') &&
                  moment(i.end).endOf('minute') >=
                  moment(tempDate).endOf('minute')
                );
              })
              .map(i => {
                return {
                  begin: moment(i.begin),
                  end: moment(i.end)
                };
              });
            if (sameMinuteRanges && sameMinuteRanges.length !== 0) {
              if (
                !isValidSameDateTime(
                  tempDate,
                  sameMinuteRanges[0].begin,
                  'minutes'
                )
              ) {
                sameMinuteRanges[0].begin = moment(tempDate).startOf('minute');
              }
              if (
                !isValidSameDateTime(
                  tempDate,
                  sameMinuteRanges[sameMinuteRanges.length - 1].end,
                  'minutes'
                )
              ) {
                sameMinuteRanges[sameMinuteRanges.length - 1].end = moment(
                  tempDate
                ).endOf('minute');
              }
              let seconds = [];
              sameMinuteRanges.map(i => {
                let min = moment(i.begin).seconds();
                let max = moment(i.end).seconds();
                seconds = seconds.concat(_range(min, max + 1));
              });
              if (_timeSelectRangeType === 'ONLY_RANGE') {
                return totalSeconds.filter(i => !seconds.includes(i));
              } else {
                return totalSeconds.filter(i => seconds.includes(i));
              }
            }
            return [];
          }
        };
      }
    } catch (error) {
      console.error(error)
    }
  };

  // 处理时间禁用
  const _disabledTime = useCallback(
    (date, partical) => {
      try {
        if (partical) modelRef.current = partical;
        if (_timeSelectRangeType === 'ANY') {
          return false;
        }
        if (!date) {
          return {
            disabledHours: () => Array.from({ length: 24 }, (_, index) => index),
            disabledMinutes: () => Array.from({ length: 60 }, (_, index) => index),
            disabledSeconds: () => Array.from({ length: 60 }, (_, index) => index),
          };
        }
         if (isEcr && fieldCode === 'ChangeSchedule_StartEndTime') {
          if (rangeValue?.[0] && modelRef.current === 'end') {
            const startDate = moment(rangeValue[0]);
            const maxEndDate = moment(startDate).add(3, 'days');
            if (date.format('YYYY-MM-DD') === maxEndDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => Array.from({ length: 24 }, (_, i) => i).filter(h => h > startHour),
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m > startMinute);
                  }
                  return [];
                },
                disabledSeconds: () => []
              };
            } else if (date.format('YYYY-MM-DD') === startDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => Array.from({ length: 24 }, (_, i) => i).filter(h => h < startHour),
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m <= startMinute);
                  }
                  return [];
                },
                disabledSeconds: () => []
              };
            }
          }
          return {
            disabledHours: () => [],
            disabledMinutes: () => [],
            disabledSeconds: () => []
          };
        }
        // 添加7天时间限制逻辑
        if (fieldCode === 'ChangeSchedule_StartEndTime') {
          if (rangeValue?.[0] && modelRef.current === 'end') {
            const startDate = moment(rangeValue[0]);
            const maxEndDate = moment(startDate).add(7, 'days');
            
            // 如果是第7天，需要禁用超过开始时间的小时和分钟
            if (date.format('YYYY-MM-DD') === maxEndDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => {
                  return Array.from({ length: 24 }, (_, i) => i).filter(h => h > startHour);
                },
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m > startMinute);
                  }
                  return [];
                },
                disabledSeconds: (selectedHour, selectedMinute) => {
                  return [];
                }
              };
            } else if (date.format('YYYY-MM-DD') === startDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => {
                  return Array.from({ length: 24 }, (_, i) => i).filter(h => h < startHour);
                },
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m <= startMinute);
                  }
                  return [];
                },
                disabledSeconds: (selectedHour, selectedMinute) => {
                  return [];
                }
              };
            }
          }
          if (rangeValue?.[1] && modelRef.current === 'start') {
            const endDate = moment(rangeValue[1]);
            const minStartDate = moment(endDate).subtract(7, 'days');
            // 如果是第7天，需要禁用早于结束时间的小时和分钟
            if (date.format('YYYY-MM-DD') === minStartDate.format('YYYY-MM-DD')) {
              const endHour = endDate.hours();
              const endMinute = endDate.minutes();
              // 不只是早于结束时间的时分，本身就在禁用时间分片中的时分那也不能再次放开啊
              // 先找到这个日期是否在时间分片中
              const isInServiceTime = serviceTimeRange?.find(i => {
                const pieceBegin = moment(i.begin);
                const pieceEnd = moment(i.end);
                // 只看begin和end的就行 中间不用看，中间的在日期禁用中已全天禁用，不会走到这儿
                return date.format('YYYY-MM-DD') === pieceBegin.format('YYYY-MM-DD') || date.format('YYYY-MM-DD') === pieceEnd.format('YYYY-MM-DD')
              })
              const disabledHours = [];
              const disabledMinutes = [];
              if (isInServiceTime) {
                const beginPiece = moment(isInServiceTime.begin);
                const endPiece = moment(isInServiceTime.end);
                if (date.format('YYYY-MM-DD') === beginPiece.format('YYYY-MM-DD')) {
                  const beginHour = beginPiece.hours();
                  const beginMinute = beginPiece.minutes();
                  for (let i = beginHour + 1; i < 24; i++) {
                    disabledHours.push(i);
                  }
                  for (let i = beginMinute + 1; i < 60; i++) {
                    disabledMinutes.push(i);
                  }
                }
                if (date.format('YYYY-MM-DD') === endPiece.format('YYYY-MM-DD')) {
                  const pendHour = endPiece.hours();
                  const pendMinute = endPiece.minutes();
                  for (let i = 0; i < pendHour; i++) {
                    disabledHours.push(i);
                  }
                  for (let i = 0; i < pendMinute; i++) {
                    disabledMinutes.push(i);
                  }
                  return {
                    disabledHours: () => {
                      return Array.from({ length: 24 }, (_, i) => i).filter(h => h < endHour || disabledHours.includes(h));
                    },
                    disabledMinutes: (selectedHour) => {
                      if (selectedHour === pendHour) {
                        return Array.from({ length: 60 }, (_, i) => i).filter(m => m < pendMinute || disabledMinutes.includes(m));
                      }
                      if (selectedHour === endHour) {
                        return Array.from({ length: 60 }, (_, i) => i).filter(m => m < endMinute);
                      }
                      return [];
                    },
                    disabledSeconds: (selectedHour, selectedMinute) => {
                      return [];
                    }
                  }
                }
                return {
                  disabledHours: () => {
                    return Array.from({ length: 24 }, (_, i) => i).filter(h => h < endHour);
                  },
                  disabledMinutes: (selectedHour) => {
                    if (selectedHour === endHour) {
                      return Array.from({ length: 60 }, (_, i) => i).filter(m => m < endMinute);
                    }
                    return []
                  },
                  disabledSeconds: (selectedHour, selectedMinute) => {
                    return [];
                  }
                };
              }
            }
          }

        }
        if (serviceTimeRange && date && rangeType === 'SERVICETIME') {
          const result = calcServiceTime(serviceTimeRange || [], date);
          return result;
        }
        if (useExtend) {
          const result = calcServiceTime(serviceTimeRange || [], date);
          return result;
        }
        if (dateRange && rangeType === 'CUSTOM') {
          const { dateMaxLimit, dateMinLimit } = dateRange;
          const _dateRange = [moment().years(-27000), moment().years(27000)];
          // 处理最小日期限制
          if (dateMinLimit) {
            const { addon, key, days, id } = dateMinLimit;
            if (addon === 'before') {
              if (key === 'today_before') {
                const _startDate = moment().subtract(days, 'day');
                _dateRange[0] = _startDate.startOf('day');
              }
            } else if (!addon && key === 'today') {
              const _startDate = moment();
              _dateRange[0] = _startDate.startOf('day');
            } else if (addon === 'after') {
              if (key === 'today_after') {
                const _startDate = moment().add(days, 'day');
                _dateRange[0] = _startDate.startOf('day');
              }
            } else if (addon === EnumDateRange.thisWeek) {
              if (key === EnumDateRange.thisWeek) {
                if (obtainCurrentLanguageState() === 'en') {
                  _dateRange[0] = moment()
                    .startOf('week')
                    .add(1, 'day');
                } else {
                  _dateRange[0] = moment().startOf('week');
                }
              }
            } else if (addon === EnumDateRange.thisMonth) {
              if (key === EnumDateRange.thisMonth) {
                _dateRange[0] = moment().startOf('month');
              }
            } else if (addon === EnumDateRange.thisYear) {
              if (key === EnumDateRange.thisYear) {
                _dateRange[0] = moment().startOf('year');
              }
            } else {
              if (!addon) {
                if (key === 'defined' && dateMinLimit?.defined) {
                  _dateRange[0] = moment(mostValuesRef.current.min);
                } else {
                  let _startDate = mostValuesRef.current.min;
                  if (_startDate) {
                    _dateRange[0] = moment(_startDate);
                  }
                }
              }
            }
          }
          // 处理最大日期限制
          if (dateMaxLimit) {
            const { addon, key, days, id } = dateMaxLimit;
            if (addon === 'before') {
              if (key === 'today_before') {
                const _endDate = moment().subtract(days, 'day');
                _dateRange[1] = _endDate.endOf('day');
              }
            } else if (!addon && key === 'today') {
              const _endDate = moment();
              _dateRange[1] = _endDate.endOf('day');
            } else if (addon === 'after') {
              if (key === 'today_after') {
                const _endDate = moment().add(days, 'day');
                _dateRange[1] = _endDate.endOf('day');
              }
            } else if (addon === EnumDateRange.thisWeek) {
              if (key === EnumDateRange.thisWeek) {
                if (obtainCurrentLanguageState() === 'en') {
                  _dateRange[1] = moment()
                    .endOf('week')
                    .add(1, 'day');
                } else {
                  _dateRange[1] = moment().endOf('week');
                }
              }
            } else if (addon === EnumDateRange.thisMonth) {
              if (key === EnumDateRange.thisMonth) {
                _dateRange[1] = moment().endOf('month');
              }
            } else if (addon === EnumDateRange.thisYear) {
              if (key === EnumDateRange.thisYear) {
                _dateRange[1] = moment().endOf('year');
              }
            } else {
              if (!addon) {
                // 自定义时间
                if (key === EnumDateRange.defined && dateMaxLimit?.defined) {
                  _dateRange[1] = moment(mostValuesRef.current.max);
                } else {
                  let _endDate = mostValuesRef.current.max;
                  if (_endDate) {
                    _dateRange[1] = moment(_endDate);
                  }
                }
              }
            }
          }
          const _dateLongRange = [
            {
              begin: _dateRange[0].valueOf(),
              end: _dateRange[1].valueOf()
            }
          ];
          const result = calcServiceTime(_dateLongRange || [], date);
          return result;
        }
        return {
          disabledHours: () => [],
          disabledMinutes: selectedHour => {
            return [];
          },
          disabledSeconds: (selectedHour, selectedMinute) => {
            return [];
          }
        };
      } catch (error) {
        console.error(error)
      }
    }, [rangeType, serviceTimeRange, _timeSelectRangeType, rangeValue, modelRef.current, isEcr]);

      // 处理时间禁用
  const _disabledTimeSchedule = useCallback(
    (date, partical) => {
      try {
        if (partical) modelRef.current = partical;
        if (_timeSelectRangeType === 'ANY') {
          return false;
        }
        if (!date) {
          return {
            disabledHours: () => Array.from({ length: 24 }, (_, index) => index),
            disabledMinutes: () => Array.from({ length: 60 }, (_, index) => index),
            disabledSeconds: () => Array.from({ length: 60 }, (_, index) => index),
          };
        }
        // 添加7天时间限制逻辑
        if (fieldCode === 'scheduleTime') {
            if (rangeValue?.[0] && modelRef.current === 'start') {
              const serverTime = moment()
              const startDate = moment(rangeValue[0]);
              const endDate = rangeValue?.[1] ? moment(rangeValue[1]) : null;
              return {
                disabledHours: () => {
                  if (startDate.isSame(serverTime, 'day')) {
                    // 当 startDate 等于 serverTime 的日期时，限制小于 serverTime 的小时
                    return getDateRange(0, serverTime.hour());
                  } else if (startDate.isAfter(serverTime, 'day')) {
                    // 当 startDate 大于 serverTime 的日期时，不限制小时
                    return [];
                  }
                  if (date.isSame(startDate, 'day') && date.isSame(endDate, 'day')) {
                    // 开始和结束日期是同一天
                    return [...getDateRange(0, startDate.hour()), ...getDateRange(endDate.hour() + 1, 24)];
                  } else if (date.isSame(startDate, 'day')) {
                    // 只是开始日期
                    return getDateRange(0, startDate.hour());
                  } else if (date.isSame(endDate, 'day')) {
                    // 只是结束日期
                    return getDateRange(endDate.hour() + 1, 24);
                  }
                  return [];
                },
                disabledMinutes: (selectedHour) => {
                  if (startDate.isSame(serverTime, 'day') && selectedHour === serverTime.hour()) {
                    // 当 startDate 等于 serverTime 的日期，且选中的小时等于 serverTime 的小时时，限制小于 serverTime 的分钟
                    return getDateRange(0, serverTime.minute());
                  } else if (startDate.isSame(serverTime, 'day') && selectedHour > serverTime.hour()) {
                    return [];
                  }else if (startDate.isAfter(serverTime, 'day')) {
                    // 当 startDate 大于 serverTime 的日期时，不限制分钟
                    return [];
                  }
                  if (date.isSame(startDate, 'day') && date.isSame(endDate, 'day')) {
                    // 开始和结束日期是同一天
                    if (selectedHour === startDate.hour() && selectedHour === endDate.hour()) {
                      const maxMinute = endDate.minutes();
                      const minMinute = startDate.minutes();
                      return Array.from({ length: 60 }, (_, index) => index).filter(i => i < minMinute || i > maxMinute);
                    }
                    if (selectedHour === startDate.hour()) {
                      return getDateRange(0, startDate.minute());
                    } else if (selectedHour === endDate.hour()) {
                      return getDateRange(endDate.minute() + 1, 60);
                    }
                  } else if (date.isSame(startDate, 'day') && selectedHour === startDate.hour()) {
                    // 只是开始日期
                    return getDateRange(0, startDate.minute());
                  } else if (date.isSame(endDate, 'day') && selectedHour === endDate.hour()) {
                    // 只是结束日期
                    return getDateRange(endDate.minute() + 1, 60);
                  }
                  return [];
                },
                disabledSeconds: () => []
              };
            }
          if (rangeValue?.[0] && modelRef.current === 'end') {
            const startDate = moment(rangeValue[0]);
            const maxEndDate = moment(startDate).add(7, 'days');
            // 如果是第7天，需要禁用超过开始时间的小时和分钟
            if (date.format('YYYY-MM-DD') === maxEndDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => {
                  return Array.from({ length: 24 }, (_, i) => i).filter(h => h > startHour);
                },
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m > startMinute);
                  }
                  return [];
                },
                disabledSeconds: (selectedHour, selectedMinute) => {
                  return [];
                }
              };
            } else if (date.format('YYYY-MM-DD') === startDate.format('YYYY-MM-DD')) {
              const startHour = startDate.hours();
              const startMinute = startDate.minutes();
              return {
                disabledHours: () => {
                  return Array.from({ length: 24 }, (_, i) => i).filter(h => h < startHour);
                },
                disabledMinutes: (selectedHour) => {
                  if (selectedHour === startHour) {
                    return Array.from({ length: 60 }, (_, i) => i).filter(m => m <= startMinute);
                  }
                  return [];
                },
                disabledSeconds: (selectedHour, selectedMinute) => {
                  return [];
                }
              };
            }
          }
          if (rangeValue?.[1] && modelRef.current === 'start') {
            const endDate = moment(rangeValue[1]);
            const minStartDate = moment(endDate).subtract(7, 'days');
            // 如果是第7天，需要禁用早于结束时间的小时和分钟
            if (date.format('YYYY-MM-DD') === minStartDate.format('YYYY-MM-DD')) {
              const endHour = endDate.hours();
              const endMinute = endDate.minutes();
              // 不只是早于结束时间的时分，本身就在禁用时间分片中的时分那也不能再次放开啊
              // 先找到这个日期是否在时间分片中
              const isInServiceTime = serviceTimeRange?.find(i => {
                const pieceBegin = moment(i.begin);
                const pieceEnd = moment(i.end);
                // 只看begin和end的就行 中间不用看，中间的在日期禁用中已全天禁用，不会走到这儿
                return date.format('YYYY-MM-DD') === pieceBegin.format('YYYY-MM-DD') || date.format('YYYY-MM-DD') === pieceEnd.format('YYYY-MM-DD')
              })
              const disabledHours = [];
              const disabledMinutes = [];
              if (isInServiceTime) {
                const beginPiece = moment(isInServiceTime.begin);
                const endPiece = moment(isInServiceTime.end);
                if (date.format('YYYY-MM-DD') === beginPiece.format('YYYY-MM-DD')) {
                  const beginHour = beginPiece.hours();
                  const beginMinute = beginPiece.minutes();
                  for (let i = beginHour + 1; i < 24; i++) {
                    disabledHours.push(i);
                  }
                  for (let i = beginMinute + 1; i < 60; i++) {
                    disabledMinutes.push(i);
                  }
                }
                if (date.format('YYYY-MM-DD') === endPiece.format('YYYY-MM-DD')) {
                  const pendHour = endPiece.hours();
                  const pendMinute = endPiece.minutes();
                  for (let i = 0; i < pendHour; i++) {
                    disabledHours.push(i);
                  }
                  for (let i = 0; i < pendMinute; i++) {
                    disabledMinutes.push(i);
                  }
                  return {
                    disabledHours: () => {
                      return Array.from({ length: 24 }, (_, i) => i).filter(h => h < endHour || disabledHours.includes(h));
                    },
                    disabledMinutes: (selectedHour) => {
                      if (selectedHour === pendHour) {
                        return Array.from({ length: 60 }, (_, i) => i).filter(m => m < pendMinute || disabledMinutes.includes(m));
                      }
                      if (selectedHour === endHour) {
                        return Array.from({ length: 60 }, (_, i) => i).filter(m => m < endMinute);
                      }
                      return [];
                    },
                    disabledSeconds: (selectedHour, selectedMinute) => {
                      return [];
                    }
                  }
                }
                return {
                  disabledHours: () => {
                    return Array.from({ length: 24 }, (_, i) => i).filter(h => h < endHour);
                  },
                  disabledMinutes: (selectedHour) => {
                    if (selectedHour === endHour) {
                      return Array.from({ length: 60 }, (_, i) => i).filter(m => m < endMinute);
                    }
                    return []
                  },
                  disabledSeconds: (selectedHour, selectedMinute) => {
                    return [];
                  }
                };
              }
            }
          }
        }
        return {
          disabledHours: () => [],
          disabledMinutes: selectedHour => {
            return [];
          },
          disabledSeconds: (selectedHour, selectedMinute) => {
            return [];
          }
        };
      } catch (error) {
        console.error(error)
      }
    }, [rangeType, rangeValue, modelRef.current]);


  // reversion_time &implementation_time should within change_schedule_time
  const disabledDateLimit = useCallback(
    current => {
      // Disable dates outside ChangeSchedule_StartEndTime range for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time
      if (limitTimes && (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time'))) {
        return current && (current.isBefore(limitTimes.startDate, 'day') || current.isAfter(limitTimes.endDate, 'day'))
      }
      if (implementationTime && fieldCode == 'Implementation_Time') {
        return current && (current.isBefore(implementationTime.startDate, 'day') || current.isAfter(implementationTime.endDate, 'day'))
      }
      if (_timeSelectRangeType === 'ANY') return false;
      if (rangeType === 'CUSTOM') {
        if (dateRange) {
          const { dateMaxLimit, dateMinLimit } = dateRange;
          const _dateRange = [];
          // 处理最小日期限制
          if (dateMinLimit) {
            const { addon, key, days, id } = dateMinLimit;
            if (addon === 'before') {
              if (key === 'today_before') {
                const _startDate = moment().subtract(days, 'day');
                _dateRange[0] = _startDate.startOf('day');
              }
            } else if (!addon && key === 'today') {
              const _startDate = moment();
              _dateRange[0] = _startDate.startOf('day');
            } else if (addon === 'after') {
              if (key === 'today_after') {
                const _startDate = moment().add(days, 'day');
                _dateRange[0] = _startDate.startOf('day');
              }
            } else if (addon === EnumDateRange.thisWeek) {
              if (key === EnumDateRange.thisWeek) {
                if (obtainCurrentLanguageState() === 'en') {
                  _dateRange[0] = moment()
                    .startOf('week')
                    .add(1, 'day');
                } else {
                  _dateRange[
                    _timeSelectRangeType === 'ONLY_RANGE' ? 0 : 1
                  ] = moment().startOf('week');
                }
              }
            } else if (addon === EnumDateRange.thisMonth) {
              if (key === EnumDateRange.thisMonth) {
                _dateRange[0] = moment().startOf('month');
              }
            } else if (addon === EnumDateRange.thisYear) {
              if (key === EnumDateRange.thisYear) {
                _dateRange[0] = moment().startOf('year');
              }
            } else {
              if (!addon) {
                // 自定义时间
                if (key === 'defined' && dateMinLimit?.defined) {
                  _dateRange[0] = moment(mostValuesRef.current.min).startOf('day');
                } else {
                  let _startDate = mostValuesRef.current.min;
                  if (_startDate) {
                    _dateRange[0] = moment(_startDate).startOf('day');
                  }
                }
              }
            }
          }
          // 处理最大日期限制
          if (dateMaxLimit) {
            const { addon, key, days, id } = dateMaxLimit;
            if (addon === 'before') {
              if (key === 'today_before') {
                const _endDate = moment().subtract(days, 'day');
                _dateRange[1] = _endDate.endOf('day');
              }
            } else if (!addon && key === 'today') {
              const _endDate = moment();
              _dateRange[1] = _endDate.endOf('day');
            } else if (addon === 'after') {
              if (key === 'today_after') {
                const _endDate = moment().add(days, 'day');
                _dateRange[1] = _endDate.endOf('day');
              }
            } else if (addon === EnumDateRange.thisWeek) {
              if (key === EnumDateRange.thisWeek) {
                if (obtainCurrentLanguageState() === 'en') {
                  _dateRange[1] = moment()
                    .endOf('week')
                    .add(1, 'day');
                } else {
                  _dateRange[1] = moment().endOf('week');
                }
              }
            } else if (addon === EnumDateRange.thisMonth) {
              if (key === EnumDateRange.thisMonth) {
                _dateRange[1] = moment().endOf('month');
              }
            } else if (addon === EnumDateRange.thisYear) {
              if (key === EnumDateRange.thisYear) {
                _dateRange[1] = moment().endOf('year');
              }
            } else {
              if (!addon) {
                // 自定义时间
                if (key === EnumDateRange.defined && dateMaxLimit?.defined) {
                  _dateRange[1] = moment(mostValuesRef.current.max).endOf('day');
                } else {
                  let _endDate = mostValuesRef.current.max;
                  if (_endDate) {
                    _dateRange[1] = moment(_endDate).endOf('day');
                  }
                }
              }
            }
          }
          // 根据日期范围判断是否禁用
          if (_dateRange[0] && !_dateRange[1]) {
            return current < _dateRange[0];
          } else if (_dateRange[1] && !_dateRange[0]) {
            return current > _dateRange[1];
          } else if (_dateRange[0] && _dateRange[1]) {
            return !(current >= _dateRange[0] && current <= _dateRange[1])
          } else {
            return false;
          }
        } else {
          return false;
        }
      } else {
        if (serviceTimeRange && serviceTimeRange?.length) {
          const _dateRanges = serviceTimeRange.map(i => ({
            begin: moment(i.begin),
            end: moment(i.end)
          }));
          if (_timeSelectRangeType === 'ONLY_RANGE') {
            return !_dateRanges.some(
              i =>
                i.begin.startOf('day') <= current &&
                i.end.endOf('day') >= current
            );
          } else {
            let result = calcServiceTime(serviceTimeRange, current);
            if (result) {
              return result.disabledHours().length === 24;
            }
            return false;
          }
        } else {
          return false;
        }
      }
    },
    [rangeType, serviceTimeRange, _timeSelectRangeType, rangeValue, modelRef.current]
  );

  // 辅助函数，生成指定范围的数组
  const getDateRange = (start, end) => {
    const result = [];
    for (let i = start;i < end;i++) {
      result.push(i);
    }
    return result;
  }

  // reversion_time & implementation_time should within schedule time
  const _disabledTimeLimit = useCallback(
    (date, partical) => {
      if (partical) modelRef.current = partical;
      if (!date) {
        return {
          disabledHours: () => Array.from({ length: 24 }, (_, index) => index),
          disabledMinutes: () => Array.from({ length: 60 }, (_, index) => index),
          disabledSeconds: () => Array.from({ length: 60 }, (_, index) => index),
        };
      }
      // Handle time limits for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time (start time)
      if (date && modelRef.current === 'start' && limitTimes && (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time'))) {
        const startMoment = moment(limitTimes.startDate)
        const endMoment = moment(limitTimes.endDate);
        return {
          disabledHours: () => {
            if (date.isSame(startMoment, 'day') && date.isSame(endMoment, 'day')) {
              // 开始和结束日期是同一天
              return [...getDateRange(0, startMoment.hour()), ...getDateRange(endMoment.hour() + 1, 24)];
            } else if (date.isSame(startMoment, 'day')) {
              // 只是开始日期
              return getDateRange(0, startMoment.hour());
            } else if (date.isSame(endMoment, 'day')) {
              // 只是结束日期
              return getDateRange(endMoment.hour() + 1, 24);
            }
            return [];
          },
          disabledMinutes: (selectedHour) => {
            if (date.isSame(startMoment, 'day') && date.isSame(endMoment, 'day')) {
              // 开始和结束日期是同一天
              if (selectedHour === startMoment.hour() && selectedHour === endMoment.hour()) {
                const maxMinute = endMoment.minutes()
                const minMinute = startMoment.minutes()
                return Array.from({ length: 60 }, (_, index) => index).filter(i => i < minMinute || i > maxMinute)
              }
              if (selectedHour === startMoment.hour()) {
                return getDateRange(0, startMoment.minute());
              } else if (selectedHour === endMoment.hour()) {
                return getDateRange(endMoment.minute() + 1, 60);
              }
            } else if (date.isSame(startMoment, 'day') && selectedHour === startMoment.hour()) {
              // 只是开始日期
              return getDateRange(0, startMoment.minute());
            } else if (date.isSame(endMoment, 'day') && selectedHour === endMoment.hour()) {
              // 只是结束日期
              return getDateRange(endMoment.minute() + 1, 60);
            }
            return [];
          },
          disabledSeconds: (selectedHour, selectedMinute) => {
            if (date.isSame(startMoment, 'day') && selectedHour === startMoment.hour() && selectedMinute === startMoment.minute()) {
              return getDateRange(0, startMoment.second());
            }
            return [];
          }
        };
      }
      // Handle time limits for Reversion_Time, ScheduledDowntime_Time, and ScheduledMaintenance_Time (end time)
      if (date && modelRef.current === 'end' && limitTimes && (fieldCode == 'Reversion_Time' || (fieldCode == 'ScheduledDowntime_Time' || fieldCode == 'ScheduledMaintenance_Time'))) {
        const endMoment = moment(limitTimes.endDate);
        const startMoment = moment(rangeValue?.[0] || limitTimes.startDate)
        if (date.isSame(endMoment, 'day') && date.isSame(startMoment, 'day')) {
          return {
            disabledHours: () => [
              ...getDateRange(0, startMoment.hour()),
              ...getDateRange(endMoment.hour() + 1, 24)
            ],
            disabledMinutes: (selectedHour) => {
              if (selectedHour === startMoment.hour() && selectedHour === endMoment.hour()) {
                const maxMinute = endMoment.minutes()
                const minMinute = startMoment.minutes()
                return Array.from({ length: 60 }, (_, index) => index).filter(i => i < minMinute || i > maxMinute)
              }
              if (selectedHour === startMoment.hour()) {
                return getDateRange(0, startMoment.minute());
              }
              if (selectedHour === endMoment.hour()) {
                return getDateRange(endMoment.minute() + 1, 60);
              }
              return [];
            },
            disabledSeconds: (selectedHour, selectedMinute) => {
              if (selectedHour === endMoment.hour() && selectedMinute === endMoment.minute()) {
                return getDateRange(endMoment.second() + 1, 60);
              }
              return [];
            }
          };
        } else if (date.isSame(endMoment, 'day')) {
          return {
            disabledHours: () => getDateRange(endMoment.hour() + 1, 24),
            disabledMinutes: (selectedHour) => {
              if (selectedHour === endMoment.hour()) {
                return getDateRange(endMoment.minute() + 1, 60);
              }
              return [];
            },
            disabledSeconds: (selectedHour, selectedMinute) => {
              if (selectedHour === endMoment.hour() && selectedMinute === endMoment.minute()) {
                return getDateRange(endMoment.second() + 1, 60);
              }
              return [];
            }
          };
        } if (date.isSame(startMoment, 'day')) {
          // please check it with mr , maybe convert when sync code.
          // 添加这个判断，处理结束日期与开始日期相同的情况
          return {
            disabledHours: () => getDateRange(0, startMoment.hour()),
            disabledMinutes: (selectedHour) => {
              if (selectedHour === startMoment.hour()) {
                return getDateRange(0, startMoment.minute());
              }
              return [];
            },
            disabledSeconds: (selectedHour, selectedMinute) => {
              if (selectedHour === startMoment.hour() && selectedMinute === startMoment.minute()) {
                return getDateRange(0, startMoment.second());
              }
              return [];
            },
          };
        }
      }

      // 处理implement时间范围
      if (date && modelRef.current === 'end' && implementationTime && fieldCode == 'Implementation_Time') {
        const endMoment = moment(implementationTime.endDate);
        const startMoment = moment(implementationTime.startDate)
        if (date.isSame(endMoment, 'day') && date.isSame(startMoment, 'day')) {
          return {
            disabledHours: () => [
              ...getDateRange(0, startMoment.hour()),
              ...getDateRange(endMoment.hour() + 1, 24)
            ],
            disabledMinutes: (selectedHour) => {
              if (selectedHour === startMoment.hour() && selectedHour === endMoment.hour()) {
                const maxMinute = endMoment.minutes()
                const minMinute = startMoment.minutes()
                return Array.from({ length: 60 }, (_, index) => index).filter(i => i < minMinute || i > maxMinute)
              }
              if (selectedHour === startMoment.hour()) {
                return getDateRange(0, startMoment.minute());
              }
              if (selectedHour === endMoment.hour()) {
                return getDateRange(endMoment.minute() + 1, 60);
              }
              return [];
            },
          };
        } else if (date.isSame(endMoment, 'day')) {
          // 原有的结束日期逻辑
          return {
            disabledHours: () => getDateRange(endMoment.hour() + 1, 24),
            disabledMinutes: (selectedHour) => {
              if (selectedHour === endMoment.hour()) {
                return getDateRange(endMoment.minute() + 1, 60);
              }
              return [];
            },
          };
        } else if (date.isSame(startMoment, 'day')) {
          // 原有的开始日期逻辑
          return {
            disabledHours: () => getDateRange(0, startMoment.hour()),
            disabledMinutes: (selectedHour) => {
              if (selectedHour === startMoment.hour()) {
                return getDateRange(0, startMoment.minute());
              }
              return [];
            },
          };
        }
      }
    },
    [rangeType, serviceTimeRange, _timeSelectRangeType, rangeValue, modelRef.current]
  );

  const onPanelChange = (value, mode) => {
    const currentStartDate = rangeValue[0];
    if (modelRef.current === 'start' && fieldCode === 'scheduleTime') {
      const currentStartDate = rangeValue[0];
      if (currentStartDate) {
        const newStartDate = moment(value);
        const newRangeValue = [newStartDate, null];
        setRangeValue(newRangeValue);
        const newValue = {
          startDate: handelVal(newStartDate),
          endDate: null
        };
        _onChange(newValue);
        onBlur && onBlur(newValue);
      }
    }
  };
  // 处理日期选择器打开/关闭
  const onOpenChange = open => {
    if (fieldCode == 'Implementation_Time') {
      if (!allowOpen) return;
    }
    try {
      if (open) {
        // auto selected min datetime
        // if (fieldCode == 'Implementation_Time') {
        //   if (rangeValue && !rangeValue?.[1] && rangeValue[0]) {
        //     rangeValue[1] = rangeValue[0].clone().add(1, 'minute')
        //   }
        // }
        const { dateMaxLimit, dateMinLimit } = dateRange || {};
        // 获取最小日期限制
        if (dateMinLimit && !dateMinLimit?.addon) {
          if (dateMinLimit.key === 'defined' && dateMinLimit?.defined) {
            mostValuesRef.current.min = dateMinLimit?.defined;
          } else if (dateMinLimit?.id) {
            t?.actions?.getFieldValue(dateMinLimit.id)?.then(time => {
              mostValuesRef.current.min = time;
            });
          }
        }
        // 获取最大日期限制
        if (dateMaxLimit && !dateMaxLimit?.addon) {
          if (dateMaxLimit.key === 'defined' && dateMaxLimit?.defined) {
            mostValuesRef.current.max = dateMaxLimit.defined;
          } else if (dateMaxLimit?.id) {
            t?.actions?.getFieldValue(dateMaxLimit.id)?.then(time => {
              mostValuesRef.current.max = time;
            });
          }
        }
        // // 获取扩展时间范围
        if (useExtend) {
          t.actions.getFormState(state => {
            const formData = { ...(state.values || {}), ...(t.baseActions.getBaseValue() || {}) }
            getDateRangePieces({
              formId: t.orderInfo.formId,
              formData,
              fieldCode,
              extendClassId: extendSetting[0].id,
            }).then(res => {
              if (res.code === 100000) {
                setServiceTimeRange(res.data || []);
              }
            });
          })
        }

        // 如果当前没有选中值，设置一个合法的默认值
        // if (fieldCode !== 'Implementation_Time' && (!rangeValue || !rangeValue[modelRef.current === 'start' ? 0 : 1])) {
        //   const now = moment();
        //   const currentHour = now.hours();
        //   const currentMinute = now.minutes();
        //   // 获取当前时间的禁用状态
        //   const disabledTimes = _disabledTime(now, modelRef.current);
        //   if (disabledTimes) {
        //     const disabledHours = disabledTimes.disabledHours();
        //     // 如果当前小时被禁用，找到第一个可用的小时
        //     if (disabledHours.includes(currentHour)) {
        //       for (let h = 0; h < 24; h++) {
        //         if (!disabledHours.includes(h)) {
        //           // 找到可用的小时后，设置为这个小时的00分
        //           const validTime = now.clone().hours(h).minutes(0).seconds(0);
        //           if (modelRef.current === 'start') {
        //             setRangeValue([validTime, rangeValue?.[1]]);
        //           } else {
        //             setRangeValue([rangeValue?.[0], validTime]);
        //           }
        //           break;
        //         }
        //       }
        //     } else {
        //       // 当前小时可用，检查分钟是否可用
        //       const disabledMinutes = disabledTimes.disabledMinutes(currentHour);
        //       if (disabledMinutes.includes(currentMinute)) {
        //         // 在当前小时内找到第一个可用的分钟
        //         for (let m = 0; m < 60; m++) {
        //           if (!disabledMinutes.includes(m)) {
        //             const validTime = now.clone().minutes(m).seconds(0);
        //             if (modelRef.current === 'start') {
        //               setRangeValue([validTime, rangeValue?.[1]]);
        //             } else {
        //               setRangeValue([rangeValue?.[0], validTime]);
        //             }
        //             break;
        //           }
        //         }
        //       }
        //     }
        //   }
        // }
      } else {
        if (fieldCode !== 'Implementation_Time') {
          // 关闭时处理值
          if (!rangeValue) {
            setRangeValue(undefined)
          }
          if (rangeValue && rangeValue?.[0] && rangeValue?.[1]) {
            const startTime = rangeValue[0].format("YYYY-MM-DD HH:mm")
            const endTime = rangeValue[1].format("YYYY-MM-DD HH:mm")
            let type = startTime !== endTime
            if ((!type && fieldCode == 'Reversion_Time')) {
              handleChange(rangeValue)
            } else if (type) {
              handleChange(rangeValue)
            } else {
              let copyRangeValue = [...rangeValue]
              rangeValue.forEach(item => copyRangeValue.push(item))
              modelRef.current == 'start' ? copyRangeValue[0] = undefined : copyRangeValue[1] = undefined
              setRangeValue(copyRangeValue)
            }
          } else {
            handleChange(rangeValue)
          }
        } else {
          handleChange(rangeValue)
        }
      }
      setOpen(open);
    } catch (error) {
      console.error(error)
    }
  };
  // 处理值变化
  const value = useMemo(() => {
    if (!_value) {
      setRangeValue(null)
      return null
    }
    if (_value?.startDate && _value?.endDate) {
      setRangeValue([moment(_value?.startDate), moment(_value?.endDate)])
      return [moment(_value?.startDate), moment(_value?.endDate)]
    } else {
      setRangeValue([_value.startDate ? moment(_value?.startDate) : null, _value.endDate ? moment(_value?.endDate) : null])
      return [_value.startDate ? moment(_value?.startDate) : null, _value.endDate ? moment(_value?.endDate) : null]
    }
  }, [_value])



  // 获取下一个可用的小时
  function getNextAvailableHour(bannedHours, currentHour) {
    if (!bannedHours.includes(currentHour)) return currentHour
    const banned = new Set(bannedHours);
    if (banned.size === 24) return undefined; // 所有小时均被禁用
    if (banned.size === 0) return 0; // 无禁用小时，默认返回0
    const maxBanned = Math.max(...bannedHours);
    let candidate = (maxBanned + 1) % 24;
    while (banned.has(candidate)) {
      candidate = (candidate + 1) % 24;
    }
    return candidate;
  }
  // 获取下一个可用的分钟或秒
  function getNextAvailableMAndS(bannedTimes, currentHour) {
    if (!bannedTimes.includes(currentHour)) return currentHour
    const banned = new Set(bannedTimes);
    if (banned.size === 60) return undefined; // 所有时间均被禁用
    if (banned.size === 0) return 0; // 无禁用时间，默认返回0
    const maxBanned = Math.max(...bannedTimes);
    let candidate = (maxBanned + 1) % 60;
    while (banned.has(candidate)) {
      candidate = (candidate + 1) % 60;
    }
    return candidate;
  }

    function getLastAvailableHour(bannedHours) {
      const banned = new Set(bannedHours);
      if (banned.size === 24) return undefined;
      if (banned.size === 0) return 23;
      for (let h = 23; h >= 0; h--) {
        if (!banned.has(h)) return h;
      }
      return undefined;
    }
  
    function getLastAvailableMAndS(bannedTimes, max = 59) {
      const banned = new Set(bannedTimes);
      if (banned.size === 60) return undefined;
      if (banned.size === 0) return max;
      for (let m = max; m >= 0; m--) {
        if (!banned.has(m)) return m;
      }
      return undefined;
    }
  
    function isLastSelectableEndDay(date) {
      if(!date || !rangeValue?.[0]) return false;
      const currentDateDisabled = disabledEndDate(date);
      if(currentDateDisabled) return false;
      const nextDay = moment(date).add(1, 'day');
      const nextDayDisabled =disabledEndDate(nextDay);
      return nextDayDisabled == true;
    }

  const disabledTime = (...args) => {
    if (fieldCode === 'Implementation_Time' || fieldCode === 'Reversion_Time' || (fieldCode === 'ScheduledDowntime_Time' || fieldCode === 'ScheduledMaintenance_Time')) return _disabledTimeLimit(...args)
    if(fieldCode === 'scheduleTime') return _disabledTimeSchedule(...args)
    return _disabledTime(...args)
  }
  const disabledDate = (...args) => {
    if (fieldCode === 'Implementation_Time' || fieldCode === 'Reversion_Time' || (fieldCode === 'ScheduledDowntime_Time' || fieldCode === 'ScheduledMaintenance_Time')) return disabledDateLimit(...args)
    if(fieldCode === 'scheduleTime') return disabledDateSchedule(...args)
    return _disabledDate(...args)
  }
    const disabledStartDate = (current) => {
    if(!current) return false;

    if(isEcr && fieldCode === 'ChangeSchedule_StartEndTime' && rangeValue?.[1]){
      const endDate = moment(rangeValue[1]);
      const minStartDate = moment(endDate).subtract(3, 'days').startOf('day');
      return current.isBefore(minStartDate, 'day') || current.isAfter(endDate, 'day');
    }

    const baseDisabled = disabledDate(current)
    if(baseDisabled) return true;

    if(rangeValue?.[1] && modelRef.current === 'start'){
      return current.isAfter(rangeValue[1],'day')
    }

    return false;
  }
  const disabledEndDate = (current) => {
    if(!current) return false;
    if(isEcr && fieldCode === 'ChangeSchedule_StartEndTime' && rangeValue?.[0]){
      const startDate = moment(rangeValue[0]).startOf('day');
      const maxDate = moment(startDate).add(3, 'days').endOf('day');
      return current.isBefore(startDate, 'day') || current.isAfter(maxDate, 'day');
    }

    const baseDisabled = disabledDate(current)
    if(baseDisabled) return true;

    if(rangeValue?.[0] && modelRef.current === 'end'){
        return current.isBefore(rangeValue[0], 'day')
    }

    return false;
  }

  // 渲染组件
  return (
    <div className={styles['dynamic-date']} ref={wrapperRef}>
      {disabled ? (
        <div className={styles['readonly-date']}>
          {value ? `${value?.[0]?.format?.(_dateFormat) || ''} - ${value?.[1]?.format?.(_dateFormat) || ''}` : '--'}
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px'}}>
          <DatePicker
            value={rangeValue?.[0]}
            disabled={fieldCode == 'Implementation_Time' && rangeValue?.[0] ? true : isBusinessPanel}
            disabledDate={disabledStartDate}
            onChange={(date) =>{
              modelRef.current = 'start';
              const newValue = [date, rangeValue?.[1]];
              if (date && newValue[1] && date.isAfter(newValue[1])){
                newValue[1] = null;
              }
              updateRangeValue(newValue)
              if(!date){
                handleChange(newValue);
              }
            }}
            onSelect={(date) =>{
              modelRef.current = 'start';
              if(date){
                const disabledTimes = disabledTime(date,'start')
                if (disabledTimes && disabledTimes.disabledHours ) {
                  try {
                    const disabledHours = disabledTimes.disabledHours()
                    const candidate = getNextAvailableHour(disabledHours, date.hours())
                    const disabledMinutes = disabledTimes.disabledMinutes(candidate)
                    const m = getNextAvailableMAndS(disabledMinutes, date.minutes()) ?? date.minutes()
                    date =date.clone().hours(candidate).minutes(m)
                  } catch (error) {
                    console.error('Error in disabledTimes handling:', error);
                  }
                }
              }
              const newValue = [date, rangeValue?.[1]];
              if (date && newValue[1] && date.isAfter(newValue[1])){
                newValue[1] = null;
              }
              updateRangeValue(newValue)
            }}
            showTime={[
              EnumDateFormatType.all,
              EnumDateFormatType.yearMonthDayHoursMinutes
            ].includes(dateFormat)}
            format={_dateFormat}
            placeholder="Enter Start time"
            suffixIcon={_suffixIcon}
            allowClear={true}
            open={startOpen}
            onOpenChange={(open) => {
              modelRef.current = 'start';
              if(open){
                setStartOpen(open);
                onOpenChange(true)
              }else {
                setStartOpen(open);
                const currentRangeValue =rangeValueRef.current;
                if(currentRangeValue){
                  handleChange(currentRangeValue)
                }else {
                  handleChange(null)
                }
                setOpen(false)
              }
            }}
            dropdownClassName={`fs-${formLayout?.fontSize} custom-date-range-picker`}
            getPopupContainer={getPopupContainer || (() => document.body)}
            disabledTime={(current) => disabledTime(current, 'start')}
            style={{ flex: 1}}
            onPickerValueChange={(current) => {
              if (!current ) return;
              const disabledTimes = disabledTime(current,'start')
              if (disabledTimes && disabledTimes.disabledHours && current) {
                try {
                  const disabledHours = disabledTimes.disabledHours()
                  const candidate = getNextAvailableHour(disabledHours, current.hours())
                  const disabledMinutes = disabledTimes.disabledMinutes(candidate)
                  const m = getNextAvailableMAndS(disabledMinutes, current.minutes()) ?? current.minutes()
                  const disabledSeconds =disabledTime.disabledSeconds(m)
                  const s = getNextAvailableMAndS(disabledSeconds,current.seconds()) ?? current.seconds()
                  const time = current.clone().hours(candidate).minutes(m).seconds(s)
                  if (!moment.isMoment(time)) return;
                  const newValue = time.isAfter(rangeValue?.[1]) ? [time,null] : [time,rangeValue?.[1]]
                  updateRangeValue(newValue)
                } catch (error) {
                  console.error('Error in disabledTimes handling:', error);
                }
              }
            }}
            onPanelChange={onPanelChange}
          />
          <span style={{ color: '#d9d9d9'}}>—</span>
          <DatePicker
            value={rangeValue?.[1]}
            disabled={isBusinessPanel}
            disabledDate={disabledEndDate}
            onChange={(date) =>{
              modelRef.current = 'end';
              const newValue = [rangeValue?.[0],date];
              if (date && newValue[0] && date.isBefore(newValue[0])){
                return;
              }
              updateRangeValue(newValue)
              if(!date){
                handleChange(newValue);
              }
            }}
            onSelect={(date) =>{
              modelRef.current = 'end';
              if(date){
                const disabledTimes = disabledTime(date,'end')
                if (disabledTimes && disabledTimes.disabledHours ) {
                  try {
                    const disabledHours = disabledTimes.disabledHours()
                    const candidate = getNextAvailableHour(disabledHours, date.hours())
                    const disabledMinutes = disabledTimes.disabledMinutes(candidate)
                    const m = getNextAvailableMAndS(disabledMinutes, date.minutes()) ?? date.minutes()
                    date = date.clone().hours(candidate).minutes(m)
                  } catch (error) {
                    console.error('Error in disabledTimes handling:', error);
                  }
                }
              }
              const newValue = [rangeValue?.[0],date];
              if (date && newValue[0] && date.isBefore(newValue[0])){
                return;
              }
              updateRangeValue(newValue)
            }}
            showTime={[
              EnumDateFormatType.all,
              EnumDateFormatType.yearMonthDayHoursMinutes
            ].includes(dateFormat)}
            format={_dateFormat}
            placeholder="Enter End time"
            suffixIcon={_suffixIcon}
            allowClear={true}
            open={endOpen}
            onOpenChange={(open) => {
              modelRef.current = 'end';
              if(open){
                setEndOpen(open);
                onOpenChange(true)
              }else {
                setEndOpen(open)
                const currentRangeValue = rangeValueRef.current;
                if(currentRangeValue){
                  handleChange(currentRangeValue)
                } else {
                  handleChange(null)
                }
                setOpen(false)
              }
            }}
            dropdownClassName={`fs-${formLayout?.fontSize} custom-date-range-picker`}
            getPopupContainer={getPopupContainer || (() => document.body)}
            disabledTime={(current) => disabledTime(current, 'end')}
            style={{ flex: 1}}
            onPickerValueChange={(current) => {
              if (!current || !rangeValue?.[1]) return;
              const disabledTimes = disabledTime(current,'end')
              if (disabledTimes && disabledTimes.disabledHours && current) {
                try {
                  const disabledHours = disabledTimes.disabledHours()
                  const candidate = getNextAvailableHour(disabledHours, current.hours())
                  const disabledMinutes = disabledTimes.disabledMinutes(candidate)
                  const m = getNextAvailableMAndS(disabledMinutes, current.minutes()) ?? current.minutes()
                  const disabledSeconds =disabledTime.disabledSeconds(m)
                  const s = getNextAvailableMAndS(disabledSeconds,current.seconds()) ?? current.seconds()
                  const time = current.clone().hours(candidate).minutes(m).seconds(s)
                  if (!moment.isMoment(time)) return;
                  updateRangeValue([rangeValue?.[0],time])
                } catch (error) {
                  console.error('Error in disabledTimes handling:', error);
                }
              }
            }}
            onPanelChange={onPanelChange}
          />
        </div>
      )}
    </div>
  );
};



export default IDate;
