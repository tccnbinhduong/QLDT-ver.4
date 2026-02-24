import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  FileDown, 
  Trash2, 
  Copy,
  AlertCircle,
  Filter,
  Users,
  BookOpen,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  MoreHorizontal,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'react-hot-toast';
import { 
  ClassInfo, 
  Subject, 
  Teacher, 
  Schedule, 
  SHIFTS, 
  SCHEDULE_STATUSES,
  PRACTICE_GROUPS
} from '../types';
import { cn } from '../lib/utils';
import * as XLSX from 'xlsx';

// Helper to get start of week
const getStartOfWeek = (date: Date) => {
  const diff = date.getDate() - date.getDay() + (date.getDay() === 0 ? -6 : 1);
  return new Date(date.setDate(diff));
};

// Helper to format date
const formatDate = (date: Date) => date.toISOString().split('T')[0];

const getAutoStatus = (dateStr?: string, currentStatus?: string) => {
  if (currentStatus === 'Nghỉ' || currentStatus === 'Tiết bổ sung' || currentStatus === 'Thi') {
    return currentStatus;
  }
  if (!dateStr) return 'Sẽ học';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const scheduleDate = new Date(dateStr);
  scheduleDate.setHours(0, 0, 0, 0);

  if (scheduleDate > today) return 'Sẽ học';
  if (scheduleDate < today) return 'Đã học';
  return 'Đang học';
};

export default function ScheduleManagement() {
  const [currentWeekStart, setCurrentWeekStart] = useState(getStartOfWeek(new Date()));
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  
  const [selectedShift, setSelectedShift] = useState<string>(SHIFTS[0]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [selectedCombinedClassIds, setSelectedCombinedClassIds] = useState<number[]>([]);
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [scheduleToDelete, setScheduleToDelete] = useState<Schedule | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [allSchedules, setAllSchedules] = useState<Schedule[]>([]); // To check collisions globally
  const [allSchedulesForClass, setAllSchedulesForClass] = useState<Schedule[]>([]);
  const [progressData, setProgressData] = useState<any[]>([]);

  const [draggedSchedule, setDraggedSchedule] = useState<Schedule | null>(null);
  const [copiedSchedule, setCopiedSchedule] = useState<Schedule | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, schedule?: Schedule, date?: string, startPeriod?: number } | null>(null);

  const [teacherSearch, setTeacherSearch] = useState('');
  const [isTeacherDropdownOpen, setIsTeacherDropdownOpen] = useState(false);
  const teacherDropdownRef = useRef<HTMLDivElement>(null);

  const [examTeacherSearch, setExamTeacherSearch] = useState('');
  const [isExamTeacherDropdownOpen, setIsExamTeacherDropdownOpen] = useState(false);
  const examTeacherDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (teacherDropdownRef.current && !teacherDropdownRef.current.contains(event.target as Node)) {
        setIsTeacherDropdownOpen(false);
      }
      if (examTeacherDropdownRef.current && !examTeacherDropdownRef.current.contains(event.target as Node)) {
        setIsExamTeacherDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [formData, setFormData] = useState<Partial<Schedule>>({
    start_period: 1,
    num_periods: 5,
    status: 'Sẽ học',
    is_exam: false
  });

  const [examData, setExamData] = useState<Partial<Schedule>>({
    start_period: 1,
    num_periods: 5,
    status: 'Thi',
    is_exam: true
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedClassId) {
      fetchSchedules();
    }
  }, [selectedClassId, currentWeekStart]);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const fetchInitialData = async () => {
    try {
      const [clsRes, subRes, teachRes, progRes] = await Promise.all([
        fetch('/api/classes'),
        fetch('/api/subjects'),
        fetch('/api/teachers'),
        fetch('/api/class-subject-progress')
      ]);
      setClasses(await clsRes.json());
      setSubjects(await subRes.json());
      setTeachers(await teachRes.json());
      setProgressData(await progRes.json());
    } catch (err) {
      toast.error('Lỗi tải dữ liệu ban đầu');
    }
  };

  const fetchSchedules = async () => {
    if (!selectedClassId) return;
    const end = new Date(currentWeekStart);
    end.setDate(end.getDate() + 6);
    
    try {
      const res = await fetch(`/api/schedules?class_id=${selectedClassId}&start_date=${formatDate(currentWeekStart)}&end_date=${formatDate(end)}`);
      setSchedules(await res.json());
      
      // Also fetch all schedules for this week to check collisions
      const allRes = await fetch(`/api/schedules?start_date=${formatDate(currentWeekStart)}&end_date=${formatDate(end)}`);
      setAllSchedules(await allRes.json());

      // Fetch all schedules for this class to calculate progress
      const classAllRes = await fetch(`/api/schedules?class_id=${selectedClassId}`);
      setAllSchedulesForClass(await classAllRes.json());
    } catch (err) {
      toast.error('Lỗi tải lịch học');
    }
  };

  const filteredClasses = useMemo(() => {
    return classes.filter(c => c.shift === selectedShift);
  }, [classes, selectedShift]);

  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(currentWeekStart);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [currentWeekStart]);

  const selectedClass = useMemo(() => {
    return classes.find(c => c.id === selectedClassId);
  }, [classes, selectedClassId]);

  const getSubjectStatus = (subjectId: number) => {
    if (!selectedClassId) return 'Sắp học';
    
    const manualProgress = progressData.find(p => p.class_id === selectedClassId && p.subject_id === subjectId);
    
    const subjectSchedules = allSchedulesForClass.filter(s => {
      if (s.subject_id !== subjectId) return false;
      if (s.class_id === selectedClassId) return true;
      if (s.combined_class_ids) {
        try {
          const combined = JSON.parse(s.combined_class_ids);
          return combined.includes(selectedClassId);
        } catch (e) {
          return false;
        }
      }
      return false;
    });

    const taughtPeriods = subjectSchedules
      .filter(s => s.status === 'Đã học')
      .reduce((sum, s) => sum + s.num_periods, 0);

    const subject = subjects.find(s => s.id === subjectId);
    const isNightClass = selectedClass?.shift === 'Tối';
    const totalPeriods = isNightClass ? subject?.total_lessons_night || 0 : subject?.total_lessons_day || 0;

    let autoStatus = 'Sắp học';
    if (taughtPeriods > 0 && taughtPeriods < totalPeriods) {
      autoStatus = 'Đang học';
    } else if (taughtPeriods >= totalPeriods && totalPeriods > 0) {
      autoStatus = 'Đã học';
    }

    const isManual = manualProgress && manualProgress.status !== 'Tự động';
    return isManual ? manualProgress.status : autoStatus;
  };

  const filteredSubjects = useMemo(() => {
    if (!selectedClass) return [];

    return subjects.filter(s => {
      let isVisible = false;
      // 6 môn chung: Always show
      if (s.department === '6 môn chung') isVisible = true;
      // Specialized subjects: Must match class department
      else if (!['Văn hóa', '6 môn chung', 'Văn hóa 8 môn'].includes(s.department)) {
        isVisible = s.department === selectedClass.department;
      }
      // Cultural subjects based on system
      else if (selectedClass.system === '4 môn') {
        isVisible = s.department === 'Văn hóa';
      }
      else if (selectedClass.system === '8 môn') {
        isVisible = s.department === 'Văn hóa 8 môn';
      }
      
      if (!isVisible) return false;

      const status = getSubjectStatus(s.id!);
      return status !== 'Đã học';
    }).map(s => {
      const status = getSubjectStatus(s.id!);
      if (status === 'Đang học') {
        return { ...s, name: `${s.name} (đang học)` };
      }
      return s;
    });
  }, [subjects, selectedClass, allSchedulesForClass, progressData]);

  const checkCollision = (newSched: Partial<Schedule>, ignoreTeacherRoom?: boolean) => {
    const subject = subjects.find(s => s.id === newSched.subject_id);
    const isGeneral = subject?.is_general;

    for (const s of allSchedules) {
      if (s.id === newSched.id) continue; // Skip self if editing
      if (s.date !== newSched.date) continue;
      
      // Check time overlap
      const overlap = (newSched.start_period! >= s.start_period && newSched.start_period! < s.start_period + s.num_periods) ||
                     (s.start_period >= newSched.start_period! && s.start_period < newSched.start_period! + newSched.num_periods!);
      
      if (!overlap) continue;

      // 1. Class cannot study 2 subjects at the same time
      if (s.class_id === newSched.class_id) {
        const className = classes.find(c => c.id === s.class_id)?.name;
        return `Lớp ${className} đang học môn ${subjects.find(sub => sub.id === s.subject_id)?.name} tại phòng ${s.room}`;
      }

      // If not general subject, check more constraints
      if (!isGeneral && !ignoreTeacherRoom) {
        // 2. Teacher cannot teach 2 classes at the same time
        if (s.teacher_id === newSched.teacher_id) {
          return `Giáo viên đang dạy lớp ${classes.find(c => c.id === s.class_id)?.name}`;
        }
        // 3. Room in the same campus cannot have 2 classes at the same time
        const newClass = classes.find(c => c.id === newSched.class_id);
        const sClass = classes.find(c => c.id === s.class_id);
        if (s.room === newSched.room && newClass?.campus === sClass?.campus) {
          return `Phòng ${s.room} hiện lớp ${sClass?.name} đang học`;
        }
      }
    }
    return null;
  };

  const getAvailableClassesForGeneralSubject = (subjectId: number) => {
    const subject = subjects.find(s => s.id === subjectId);
    if (!subject || !subject.is_general || !selectedClass) return [];

    return classes.filter(c => {
      if (c.id === selectedClassId) return false;
      if (c.campus !== selectedClass.campus) return false;
      if (c.shift !== selectedClass.shift) return false;

      const dept = subject.department;
      
      // Specialized subjects
      if (!['Văn hóa', '6 môn chung', 'Văn hóa 8 môn'].includes(dept)) {
        const canLearnTogether = c.department === selectedClass.department || 
          (['Điện công nghiệp', 'Điện – điện tử'].includes(c.department) && 
           ['Điện công nghiệp', 'Điện – điện tử'].includes(selectedClass.department));
        return canLearnTogether;
      }

      // Cultural subjects
      if (dept === 'Văn hóa') {
        return c.system === '4 môn';
      }

      // 6 general subjects
      if (dept === '6 môn chung') {
        return true;
      }

      // Cultural 8 subjects
      if (dept === 'Văn hóa 8 môn') {
        return c.system === '8 môn';
      }

      return false;
    });
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;

    const allSelectedClassIds = [selectedClassId, ...selectedCombinedClassIds];
    const subject = subjects.find(s => s.id === formData.subject_id);
    const isGeneral = subject?.is_general;

    // Check collisions for all classes only when adding new schedule
    if (!editingSchedule) {
      for (const cid of allSelectedClassIds) {
        const payload = {
          ...formData,
          class_id: cid,
          combined_class_ids: JSON.stringify(allSelectedClassIds)
        };
        const collisionMsg = checkCollision(payload, isGeneral);
        if (collisionMsg) {
          toast.error(collisionMsg);
          return;
        }
      }
    }

    try {
      if (editingSchedule) {
        const combinedIds = editingSchedule.combined_class_ids ? JSON.parse(editingSchedule.combined_class_ids) : [selectedClassId];
        const isCombined = combinedIds.length > 1;

        if (isCombined) {
          const related = allSchedules.filter(s => 
            s.date === editingSchedule.date && 
            s.start_period === editingSchedule.start_period && 
            s.teacher_id === editingSchedule.teacher_id &&
            s.room === editingSchedule.room &&
            combinedIds.includes(s.class_id)
          );

          await Promise.all(related.map(s => fetch(`/api/schedules/${s.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...formData, class_id: s.class_id, combined_class_ids: editingSchedule.combined_class_ids })
          })));
        } else {
          await fetch(`/api/schedules/${editingSchedule.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...formData, class_id: selectedClassId })
          });
        }
        toast.success('Cập nhật lịch thành công');
      } else {
        for (const cid of allSelectedClassIds) {
          const payload = {
            ...formData,
            class_id: cid,
            combined_class_ids: JSON.stringify(allSelectedClassIds)
          };
          await fetch('/api/schedules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }
        toast.success('Thêm lịch thành công');
      }
      setIsAddModalOpen(false);
      setEditingSchedule(null);
      setSelectedCombinedClassIds([]);
      fetchSchedules();
    } catch (err) {
      toast.error('Lỗi lưu lịch');
    }
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;

    const payload = {
      ...examData,
      class_id: selectedClassId,
      is_exam: true,
      status: 'Thi' as const
    };

    const collisionMsg = checkCollision(payload);
    if (collisionMsg) {
      toast.error(collisionMsg);
      return;
    }

    try {
      const res = await fetch('/api/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success('Thêm lịch thi thành công');
        setIsExamModalOpen(false);
        fetchSchedules();
      }
    } catch (err) {
      toast.error('Lỗi thêm lịch thi');
    }
  };

  const handleContinueNextWeek = async () => {
    if (!selectedClassId || schedules.length === 0) {
      toast.error('Không có lịch để tiếp tục');
      return;
    }

    const nextWeekStart = new Date(currentWeekStart);
    nextWeekStart.setDate(nextWeekStart.getDate() + 7);
    
    let successCount = 0;
    let failCount = 0;
    let skipCount = 0;

    const addedPeriods: Record<number, number> = {};

    for (const s of schedules) {
      if (s.status === 'Nghỉ' || s.status === 'Tiết bổ sung' || s.is_exam) {
        continue;
      }

      const subject = subjects.find(sub => sub.id === s.subject_id);
      const isNight = selectedClass?.shift === 'Tối';
      const totalLessons = isNight ? subject?.total_lessons_night : subject?.total_lessons_day;

      const totalScheduled = allSchedulesForClass
        .filter(sch => sch.subject_id === s.subject_id && sch.status !== 'Nghỉ' && sch.status !== 'Tiết bổ sung')
        .reduce((sum, sch) => sum + sch.num_periods, 0) + (addedPeriods[s.subject_id] || 0);

      if (totalLessons && totalScheduled + s.num_periods > totalLessons) {
        skipCount++;
        continue;
      }

      const nextDate = new Date(s.date);
      nextDate.setDate(nextDate.getDate() + 7);
      
      const payload = {
        ...s,
        id: undefined,
        date: formatDate(nextDate),
        status: getAutoStatus(formatDate(nextDate))
      };

      // Check collision for next week
      const collisionMsg = checkCollision(payload);
      if (collisionMsg) {
        failCount++;
        continue;
      }

      try {
        await fetch('/api/schedules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        successCount++;
        addedPeriods[s.subject_id] = (addedPeriods[s.subject_id] || 0) + s.num_periods;
      } catch (err) {
        failCount++;
      }
    }

    if (successCount > 0) {
      toast.success(`Đã tạo ${successCount} buổi học cho tuần sau`);
      if (failCount > 0) {
        toast.error(`Có ${failCount} buổi bị trùng lịch không thể tạo`);
      }
      if (skipCount > 0) {
        toast(`Đã bỏ qua ${skipCount} buổi do đã đủ số tiết môn học`, { icon: 'ℹ️' });
      }
      setCurrentWeekStart(nextWeekStart);
    } else {
      if (skipCount > 0 && failCount === 0) {
        toast('Tất cả các môn đã học đủ số tiết', { icon: 'ℹ️' });
      } else {
        toast.error('Không thể tạo lịch cho tuần sau do trùng lịch hoặc đã đủ tiết');
      }
    }
  };

  const handleExportExcel = () => {
    if (!selectedClassId) return;
    
    const data = schedules.map(s => ({
      'Ngày': s.date,
      'Tiết': `T${s.start_period}-${s.start_period + s.num_periods - 1}`,
      'Môn học': s.is_exam ? `THI: ${subjects.find(sub => sub.id === s.subject_id)?.name}` : subjects.find(sub => sub.id === s.subject_id)?.name,
      'Giáo viên': teachers.find(t => t.id === s.teacher_id)?.full_name,
      'Phòng': s.room,
      'Trạng thái': s.status
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "LichHoc");
    XLSX.writeFile(wb, `LichHoc_${selectedClass?.name}_${formatDate(currentWeekStart)}.xlsx`);
  };

  const handleDeleteSchedule = (schedule: Schedule) => {
    setScheduleToDelete(schedule);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteSchedule = async () => {
    if (!scheduleToDelete) return;
    
    const combinedIds = scheduleToDelete.combined_class_ids ? JSON.parse(scheduleToDelete.combined_class_ids) : [];
    const isCombined = combinedIds.length > 1;

    try {
      if (isCombined) {
        // Find all related schedules
        const related = allSchedules.filter(s => 
          s.date === scheduleToDelete.date && 
          s.start_period === scheduleToDelete.start_period && 
          s.teacher_id === scheduleToDelete.teacher_id &&
          s.room === scheduleToDelete.room &&
          combinedIds.includes(s.class_id)
        );
        await Promise.all(related.map(s => fetch(`/api/schedules/${s.id}`, { method: 'DELETE' })));
      } else {
        await fetch(`/api/schedules/${scheduleToDelete.id}`, { method: 'DELETE' });
      }
      toast.success('Đã xóa');
      setIsDeleteModalOpen(false);
      setScheduleToDelete(null);
      fetchSchedules();
    } catch (err) {
      toast.error('Lỗi xóa lịch');
    }
  };

  const handleDragStart = (e: React.DragEvent, schedule: Schedule) => {
    setDraggedSchedule(schedule);
    e.dataTransfer.setData('scheduleId', String(schedule.id));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, date: string, startPeriod: number) => {
    e.preventDefault();
    if (!draggedSchedule) return;

    const combinedIds = draggedSchedule.combined_class_ids ? JSON.parse(draggedSchedule.combined_class_ids) : [];
    const isCombined = combinedIds.length > 1;
    const subject = subjects.find(s => s.id === draggedSchedule.subject_id);
    const isGeneral = subject?.is_general;

    const maxPeriods = startPeriod <= 5 ? 6 - startPeriod : 11 - startPeriod;
    const adjustedNumPeriods = Math.min(draggedSchedule.num_periods, maxPeriods);

    const payload = {
      ...draggedSchedule,
      date,
      start_period: startPeriod,
      num_periods: adjustedNumPeriods,
      status: getAutoStatus(date, draggedSchedule.status) as any
    };

    // Skip collision check for updates as requested
    try {
      if (isCombined) {
        const related = allSchedules.filter(s => 
          s.date === draggedSchedule.date && 
          s.start_period === draggedSchedule.start_period && 
          s.teacher_id === draggedSchedule.teacher_id &&
          s.room === draggedSchedule.room &&
          combinedIds.includes(s.class_id)
        );
        await Promise.all(related.map(s => fetch(`/api/schedules/${s.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...s, date, start_period: startPeriod, num_periods: adjustedNumPeriods, status: getAutoStatus(date, s.status) as any })
        })));
      } else {
        await fetch(`/api/schedules/${draggedSchedule.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      toast.success('Đã di chuyển buổi học');
      fetchSchedules();
    } catch (err) {
      toast.error('Lỗi di chuyển lịch');
    }
    setDraggedSchedule(null);
  };

  const handleContextMenu = (e: React.MouseEvent, schedule?: Schedule, date?: string, startPeriod?: number) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      schedule,
      date: date || schedule?.date,
      startPeriod: startPeriod || schedule?.start_period
    });
  };

  const handleCopy = () => {
    if (contextMenu?.schedule) {
      setCopiedSchedule(contextMenu.schedule);
      toast.success('Đã sao chép buổi học');
    }
    setContextMenu(null);
  };

  const handlePaste = async () => {
    if (!copiedSchedule || !contextMenu?.date || !contextMenu?.startPeriod) return;

    const combinedIds = copiedSchedule.combined_class_ids ? JSON.parse(copiedSchedule.combined_class_ids) : [];
    const isCombined = combinedIds.length > 1;
    const subject = subjects.find(s => s.id === copiedSchedule.subject_id);
    const isGeneral = subject?.is_general;

    const maxPeriods = contextMenu.startPeriod <= 5 ? 6 - contextMenu.startPeriod : 11 - contextMenu.startPeriod;
    const adjustedNumPeriods = Math.min(copiedSchedule.num_periods, maxPeriods);

    const isNight = selectedClass?.shift === 'Tối';
    const totalLessons = isNight ? subject?.total_lessons_night : subject?.total_lessons_day;
    
    const totalScheduled = allSchedulesForClass
      .filter(s => s.subject_id === copiedSchedule.subject_id && s.status !== 'Nghỉ' && s.status !== 'Tiết bổ sung')
      .reduce((sum, s) => sum + s.num_periods, 0);

    let finalStatus = getAutoStatus(contextMenu.date, copiedSchedule.status) as any;

    if (totalLessons && totalScheduled >= totalLessons) {
      const isExtra = window.confirm("Môn học đã học đủ số tiết. Buổi học bạn muốn thêm có phải buổi Bổ sung không?");
      if (isExtra) {
        finalStatus = 'Tiết bổ sung';
      } else {
        setContextMenu(null);
        return;
      }
    }

    const payloadBase = {
      ...copiedSchedule,
      id: undefined,
      date: contextMenu.date,
      start_period: contextMenu.startPeriod,
      num_periods: adjustedNumPeriods,
      status: finalStatus
    };

    // Check collisions
    if (isCombined) {
      for (const cid of combinedIds) {
        const checkPayload = { ...payloadBase, class_id: cid };
        const collisionMsg = checkCollision(checkPayload, isGeneral);
        if (collisionMsg) {
          toast.error(collisionMsg);
          setContextMenu(null);
          return;
        }
      }
    } else {
      const collisionMsg = checkCollision(payloadBase, isGeneral);
      if (collisionMsg) {
        toast.error(collisionMsg);
        setContextMenu(null);
        return;
      }
    }

    try {
      if (isCombined) {
        await Promise.all(combinedIds.map((cid: number) => fetch('/api/schedules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payloadBase, class_id: cid })
        })));
      } else {
        await fetch('/api/schedules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBase)
        });
      }
      toast.success('Đã dán buổi học');
      fetchSchedules();
    } catch (err) {
      toast.error('Lỗi dán lịch');
    }
    setContextMenu(null);
  };

  const handleEdit = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      subject_id: schedule.subject_id,
      teacher_id: schedule.teacher_id,
      room: schedule.room,
      date: schedule.date,
      start_period: schedule.start_period,
      num_periods: schedule.num_periods,
      practice_group: schedule.practice_group,
      status: schedule.status
    });
    setIsAddModalOpen(true);
  };

  const handleDoubleClickCell = (date: string, startPeriod: number) => {
    setEditingSchedule(null);
    const maxPeriods = startPeriod <= 5 ? 6 - startPeriod : 11 - startPeriod;
    setFormData({
      start_period: startPeriod,
      num_periods: maxPeriods,
      status: getAutoStatus(date),
      is_exam: false,
      date: date
    });
    setIsAddModalOpen(true);
  };

  const getStatusColor = (status: string) => {
    if (status === 'Thi') return 'bg-yellow-50 border-yellow-500 text-yellow-900';
    if (status === 'Nghỉ') return 'bg-slate-50 border-slate-400 text-slate-500';
    if (status === 'Tiết bổ sung') return 'bg-emerald-50 border-emerald-500 text-emerald-900';
    if (status === 'Sẽ học') return 'bg-orange-50 border-orange-500 text-slate-900';
    if (status === 'Đang học') return 'bg-sky-50 border-sky-500 text-slate-900';
    if (status === 'Đã học') return 'bg-slate-50 border-slate-300 text-slate-400';
    return 'bg-slate-50 border-slate-200 text-slate-900';
  };

  const getBadgeStyles = (status: string) => {
    if (status === 'Sẽ học') return "bg-blue-400 text-white";
    if (status === 'Đang học') return "bg-emerald-500 text-white";
    if (status === 'Đã học') return "bg-slate-400 text-white";
    if (status === 'Nghỉ') return "bg-rose-500 text-white";
    return "bg-slate-500 text-white";
  };

  const getProgress = (schedule: Schedule) => {
    if (schedule.status === 'Tiết bổ sung') return null;
    const subject = subjects.find(sub => sub.id === schedule.subject_id);
    if (!subject) return '0/0';
    
    const isNight = selectedClass?.shift === 'Tối';
    const totalLessons = isNight ? subject.total_lessons_night : subject.total_lessons_day;
    
    const sessions = allSchedulesForClass
      .filter(s => s.subject_id === schedule.subject_id && s.date <= schedule.date && s.status !== 'Tiết bổ sung')
      .sort((a, b) => a.date.localeCompare(b.date) || a.start_period - b.start_period);
    
    let periodsStudied = 0;
    for (const s of sessions) {
      if (s.status !== 'Nghỉ') {
        periodsStudied += s.num_periods;
      }
      if (s.id === schedule.id) break;
    }
    
    return `${periodsStudied}/${totalLessons}`;
  };

  const getStatusActiveStyles = (status: string) => {
    if (status === 'Sẽ học') return "bg-amber-500 border-amber-600 text-white shadow-sm shadow-amber-500/20";
    if (status === 'Đang học') return "bg-sky-500 border-sky-600 text-white shadow-sm shadow-sky-500/20";
    if (status === 'Đã học') return "bg-sky-500 border-sky-600 text-white shadow-sm shadow-sky-500/20";
    if (status === 'Tiết bổ sung') return "bg-emerald-500 border-emerald-600 text-white shadow-sm shadow-emerald-500/20";
    if (status === 'Nghỉ') return "bg-slate-500 border-slate-600 text-white shadow-sm shadow-slate-500/20";
    return "bg-slate-900 text-white";
  };

  const formatDateShort = (date: Date) => {
    return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}`;
  };

  const renderCalendar = () => {
    if (!selectedClassId) return (
      <div className="flex flex-col items-center justify-center h-[400px] text-slate-400 bg-white rounded-3xl border border-dashed border-slate-300">
        <Calendar size={48} className="mb-4 opacity-20" />
        <p>Vui lòng chọn lớp để xem lịch</p>
      </div>
    );

    const isNightClass = selectedClass?.shift === 'Tối';
    const periods = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const displayDays = weekDays.slice(0, 6); // Thứ 2 - Thứ 7 as per image
    
    return (
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-[80px_60px_repeat(6,1fr)] overflow-x-auto min-w-[1000px]">
          {/* Header Row */}
          <div className="contents">
            <div className="p-4 bg-slate-50 border-r border-b border-slate-100 font-bold text-[10px] text-slate-500 uppercase flex items-center justify-center">Buổi</div>
            <div className="p-4 bg-slate-50 border-r border-b border-slate-100 font-bold text-[10px] text-slate-500 uppercase flex items-center justify-center">Tiết</div>
            {displayDays.map((day, idx) => (
              <div key={idx} className="p-4 bg-slate-50 border-r border-b border-slate-100 last:border-r-0 text-center">
                <p className="text-[10px] font-bold text-slate-500 uppercase">{day.toLocaleDateString('vi-VN', { weekday: 'long' })}</p>
                <p className="text-xs font-bold text-slate-900">{formatDateShort(day)}</p>
              </div>
            ))}
          </div>

          {/* Grid Body */}
          {periods.map((p) => (
            <div key={p} className="contents">
              {/* Session Column (rowspan 5) */}
              {p === 1 && (
                <div 
                  className="bg-slate-50/50 border-r border-b border-slate-100 flex items-center justify-center font-bold text-slate-900 text-sm"
                  style={{ gridRow: 'span 5' }}
                >
                  <span className="vertical-text uppercase tracking-widest">{isNightClass ? 'Tối' : 'Sáng'}</span>
                </div>
              )}
              {p === 6 && (
                <div 
                  className="bg-slate-50/50 border-r border-b border-slate-100 flex items-center justify-center font-bold text-slate-900 text-sm"
                  style={{ gridRow: 'span 5' }}
                >
                  <span className="vertical-text uppercase tracking-widest">Chiều</span>
                </div>
              )}

              {/* Period Column */}
              <div className="p-2 border-r border-b border-slate-100 flex items-center justify-center text-slate-400 font-medium text-xs bg-slate-50/20">
                {p}
              </div>

              {/* Day Cells */}
              {displayDays.map((day, dayIdx) => {
                const dayStr = formatDate(day);
                // Only render schedules that START at this period
                const cellSchedules = schedules.filter(s => s.date === dayStr && s.start_period === p);
                
                return (
                  <div 
                    key={dayIdx} 
                    className="p-1 border-r border-b border-slate-100 last:border-r-0 min-h-[40px] relative group hover:bg-slate-50/50 transition-colors"
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, dayStr, p)}
                    onContextMenu={(e) => handleContextMenu(e, undefined, dayStr, p)}
                    onDoubleClick={() => handleDoubleClickCell(dayStr, p)}
                  >
                    {cellSchedules.map(s => (
                      <div 
                        key={s.id} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, s)}
                        onContextMenu={(e) => handleContextMenu(e, s)}
                        onClick={() => handleEdit(s)}
                        style={{ 
                          height: `calc(${s.num_periods * 100}% + ${(s.num_periods - 1) * 1}px)`,
                          zIndex: 20
                        }}
                        className={cn(
                          "absolute inset-x-1 top-1 rounded-lg border-l-4 text-[10px] shadow-sm cursor-move hover:ring-2 hover:ring-brand-500/50 transition-all overflow-hidden",
                          getStatusColor(s.status)
                        )}
                      >
                        <div className="p-2 h-full flex flex-col">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              s.id && handleDeleteSchedule(s);
                            }}
                            className="absolute top-1 right-1 p-1 rounded-md hover:bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X size={12} />
                          </button>
                          <p className="font-bold text-xs text-slate-800 leading-tight mb-1">{s.is_exam ? `THI: ${subjects.find(sub => sub.id === s.subject_id)?.name}` : subjects.find(sub => sub.id === s.subject_id)?.name}</p>
                          <div className="space-y-0.5 text-[10px] text-slate-600">
                            <p><span className="font-semibold">GV:</span> {teachers.find(t => t.id === s.teacher_id)?.full_name}</p>
                            <p><span className="font-semibold">Phòng:</span> {s.room}</p>
                            {getProgress(s) && (
                              <p className="italic opacity-80"><span className="font-semibold">Tiến độ:</span> {getProgress(s)}</p>
                            )}
                            {s.combined_class_ids && JSON.parse(s.combined_class_ids).length > 1 && (
                              <p className="text-[9px] font-bold text-emerald-700 mt-1">
                                Ghép: {JSON.parse(s.combined_class_ids).map((id: number) => classes.find(c => c.id === id)?.name).filter(Boolean).join(', ')}
                              </p>
                            )}
                          </div>
                          
                          <div className="mt-auto pt-2 border-t border-slate-200/50 flex items-center justify-between">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                              getBadgeStyles(s.status)
                            )}>
                              {(s.status === 'Sẽ học' ? 'Sắp học' : s.status).toUpperCase()}
                            </span>
                            <div className="flex items-center gap-1 text-[9px] text-slate-400">
                              <Clock size={8} /> <span>T{s.start_period}-{s.start_period + s.num_periods - 1}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Quản lý lịch học và thi</h1>
          <p className="text-slate-500 text-sm">Xếp lịch, theo dõi tiến độ và quản lý kỳ thi.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all"
          >
            <FileDown size={18} className="text-emerald-600" />
            Xuất Excel
          </button>
          <button 
            onClick={() => {
              setEditingSchedule(null);
              const todayStr = formatDate(new Date());
              setFormData({
                start_period: 1,
                num_periods: 5,
                status: getAutoStatus(todayStr),
                is_exam: false,
                date: todayStr
              });
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
          >
            <Plus size={18} />
            Thêm lịch dạy
          </button>
          <button 
            onClick={() => setIsExamModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-yellow-500 text-white rounded-xl text-sm font-medium hover:bg-yellow-600 shadow-lg shadow-yellow-500/20 transition-all"
          >
            <Calendar size={18} />
            Lịch thi
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-200 flex flex-wrap items-center gap-4">
        <div className="flex p-1 bg-slate-100 rounded-xl">
          {SHIFTS.map(shift => (
            <button
              key={shift}
              onClick={() => {
                setSelectedShift(shift);
                setSelectedClassId(null);
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-xs font-bold transition-all",
                selectedShift === shift ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              {shift}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-xs">
          <Users className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <select
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 appearance-none"
            value={selectedClassId || ''}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
          >
            <option value="">Chọn lớp học</option>
            {filteredClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button 
            onClick={() => {
              const d = new Date(currentWeekStart);
              d.setDate(d.getDate() - 7);
              setCurrentWeekStart(d);
            }}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="text-sm font-bold text-slate-900 min-w-[150px] text-center">
            Tuần {currentWeekStart.getDate()}/{currentWeekStart.getMonth() + 1} - {
              (() => {
                const end = new Date(currentWeekStart);
                end.setDate(end.getDate() + 6);
                return `${end.getDate()}/${end.getMonth() + 1}`;
              })()
            }
          </span>
          <button 
            onClick={() => {
              const d = new Date(currentWeekStart);
              d.setDate(d.getDate() + 7);
              setCurrentWeekStart(d);
            }}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
          >
            <ChevronRight size={20} />
          </button>
          <button 
            onClick={handleContinueNextWeek}
            className="ml-2 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-all"
          >
            Tiếp tục lịch tuần sau
          </button>
        </div>
      </div>

      {renderCalendar()}

      {/* Ongoing Subjects Section */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden mt-8">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen size={20} className="text-brand-600" />
            Môn học bắt đầu trong tuần này
          </h3>
        </div>
        <div className="p-6">
          {(() => {
            const newSubjectsThisWeek = Array.from(new Set(schedules.map(s => s.subject_id))).filter(subId => {
              const allSchedsForSub = allSchedulesForClass.filter(s => s.subject_id === subId);
              if (allSchedsForSub.length === 0) return false;
              allSchedsForSub.sort((a, b) => a.date.localeCompare(b.date) || a.start_period - b.start_period);
              const firstSession = allSchedsForSub[0];
              return schedules.some(s => s.id === firstSession.id);
            });

            if (newSubjectsThisWeek.length === 0) {
              return <p className="text-center text-slate-400 py-4">Không có môn học nào bắt đầu trong tuần này</p>;
            }

            return (
              <div className="flex overflow-x-auto gap-4 pb-2 snap-x">
                {newSubjectsThisWeek.map(subId => {
                  const subject = subjects.find(s => s.id === subId);
                  const scheds = schedules.filter(s => s.subject_id === subId);
                  const teacher = teachers.find(t => t.id === scheds[0].teacher_id);
                  const totalPeriods = scheds.reduce((sum, s) => sum + s.num_periods, 0);
                  
                  return (
                    <div key={subId} className="min-w-[280px] max-w-[320px] flex-1 p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-brand-500/50 transition-all snap-start">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-slate-900">{subject?.name}</h4>
                        <span className="px-2 py-0.5 rounded bg-brand-100 text-brand-700 text-[10px] font-bold uppercase whitespace-nowrap ml-2">
                          {totalPeriods} tiết
                        </span>
                      </div>
                      <div className="space-y-1 text-xs text-slate-500">
                        <p className="flex items-center gap-1">
                          <Users size={12} /> GV: {teacher?.full_name}
                        </p>
                        <p className="flex items-center gap-1">
                          <Clock size={12} /> {scheds.length} buổi học
                        </p>
                      </div>
                      <button className="mt-3 w-full py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition-all">
                        Xem thư mời giảng
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Add Schedule Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
          >
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-900">{editingSchedule ? 'Cập nhật lịch dạy' : 'Thêm lịch dạy mới'}</h3>
              <button 
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingSchedule(null);
                }} 
                className="p-2 rounded-full hover:bg-slate-200 transition-colors"
              >
                <MoreHorizontal size={20} />
              </button>
            </div>
            <form onSubmit={handleAddSchedule} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Môn học</label>
                  <select 
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.subject_id || ''}
                    onChange={(e) => {
                      const sid = Number(e.target.value);
                      setFormData({...formData, subject_id: sid});
                      setSelectedCombinedClassIds([]);
                    }}
                  >
                    <option value="">Chọn môn học</option>
                    {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2 relative" ref={teacherDropdownRef}>
                  <label className="text-sm font-semibold text-slate-700">Giáo viên</label>
                  <input 
                    type="text"
                    required={!formData.teacher_id}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    placeholder="Chọn giáo viên"
                    value={isTeacherDropdownOpen ? teacherSearch : (teachers.find(t => t.id === formData.teacher_id)?.full_name || '')}
                    onChange={(e) => {
                      setTeacherSearch(e.target.value);
                      setIsTeacherDropdownOpen(true);
                      setFormData({...formData, teacher_id: undefined});
                    }}
                    onFocus={() => {
                      setIsTeacherDropdownOpen(true);
                      setTeacherSearch('');
                    }}
                  />
                  {isTeacherDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const selectedSubject = subjects.find(s => s.id === formData.subject_id);
                        const assignedTeacherIds = selectedSubject ? [selectedSubject.teacher_id_1, selectedSubject.teacher_id_2].filter(Boolean) : [];
                        
                        const assignedTeachers = teachers.filter(t => assignedTeacherIds.includes(t.id) && t.full_name.toLowerCase().includes(teacherSearch.toLowerCase()));
                        const otherTeachers = teachers.filter(t => !assignedTeacherIds.includes(t.id) && t.full_name.toLowerCase().includes(teacherSearch.toLowerCase()));

                        return (
                          <>
                            {assignedTeachers.length > 0 && (
                              <div className="p-2">
                                <div className="text-xs font-bold text-brand-600 mb-1 px-2 uppercase">Giáo viên phụ trách</div>
                                {assignedTeachers.map(t => (
                                  <div 
                                    key={t.id}
                                    className="px-4 py-2 hover:bg-slate-50 cursor-pointer rounded-lg text-sm"
                                    onClick={() => {
                                      setFormData({...formData, teacher_id: t.id});
                                      setIsTeacherDropdownOpen(false);
                                    }}
                                  >
                                    {t.full_name}
                                  </div>
                                ))}
                              </div>
                            )}
                            {otherTeachers.length > 0 && (
                              <div className="p-2 border-t border-slate-100">
                                <div className="text-xs font-bold text-slate-400 mb-1 px-2 uppercase">Giáo viên khác</div>
                                {otherTeachers.map(t => (
                                  <div 
                                    key={t.id}
                                    className="px-4 py-2 hover:bg-slate-50 cursor-pointer rounded-lg text-sm"
                                    onClick={() => {
                                      setFormData({...formData, teacher_id: t.id});
                                      setIsTeacherDropdownOpen(false);
                                    }}
                                  >
                                    {t.full_name}
                                  </div>
                                ))}
                              </div>
                            )}
                            {assignedTeachers.length === 0 && otherTeachers.length === 0 && (
                              <div className="p-4 text-center text-sm text-slate-500">Không tìm thấy giáo viên</div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {!editingSchedule && formData.subject_id && subjects.find(s => s.id === formData.subject_id)?.is_general && (
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-semibold text-slate-700">Học chung với các lớp (Môn chung)</label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 p-4 bg-slate-50 border border-slate-200 rounded-xl max-h-40 overflow-y-auto">
                      {getAvailableClassesForGeneralSubject(formData.subject_id).map(c => (
                        <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer hover:text-brand-600">
                          <input 
                            type="checkbox"
                            checked={selectedCombinedClassIds.includes(c.id!)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCombinedClassIds([...selectedCombinedClassIds, c.id!]);
                              } else {
                                setSelectedCombinedClassIds(selectedCombinedClassIds.filter(id => id !== c.id));
                              }
                            }}
                            className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                          />
                          {c.name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Phòng</label>
                  <input 
                    required
                    type="text"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.room || ''}
                    onChange={(e) => setFormData({...formData, room: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ngày dạy</label>
                  <input 
                    required
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.date || ''}
                    onChange={(e) => {
                      const newDate = e.target.value;
                      setFormData({
                        ...formData, 
                        date: newDate,
                        status: getAutoStatus(newDate, formData.status) as any
                      });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tiết bắt đầu</label>
                  <input 
                    required
                    type="number"
                    min="1" max="10"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.start_period}
                    onChange={(e) => {
                      const newStart = Number(e.target.value);
                      const maxPeriods = newStart <= 5 ? 6 - newStart : 11 - newStart;
                      setFormData({
                        ...formData, 
                        start_period: newStart,
                        num_periods: Math.min(formData.num_periods || 5, maxPeriods)
                      });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Số tiết dạy</label>
                  <input 
                    required
                    type="number"
                    min="1" max={formData.start_period ? (formData.start_period <= 5 ? 6 - formData.start_period : 11 - formData.start_period) : 5}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.num_periods}
                    onChange={(e) => setFormData({...formData, num_periods: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Nhóm TH</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={formData.practice_group || ''}
                    onChange={(e) => setFormData({...formData, practice_group: Number(e.target.value)})}
                  >
                    <option value="">Không chia nhóm</option>
                    {PRACTICE_GROUPS.map(g => <option key={g} value={g}>Nhóm {g}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-3 p-4 bg-amber-50/50 border border-amber-100 rounded-2xl">
                <h4 className="text-sm font-bold text-amber-900">Trạng thái & Điều chỉnh</h4>
                <div className="flex flex-wrap gap-2">
                  {SCHEDULE_STATUSES.map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFormData({...formData, status: status as any})}
                      className={cn(
                        "px-4 py-2 rounded-lg text-xs font-bold border transition-all",
                        formData.status === status 
                          ? getStatusActiveStyles(status)
                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                      )}
                    >
                      {status === 'Sẽ học' ? 'Sắp học' : status}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 italic">
                  *Chọn "Nghỉ" để đánh dấu buổi nghỉ. Chọn "Tiết bổ sung" cho lịch bù.
                </p>
              </div>
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingSchedule(null);
                  }}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="px-8 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-bold hover:bg-brand-700 shadow-lg shadow-brand-600/20"
                >
                  {editingSchedule ? 'Cập nhật' : 'Lưu lịch dạy'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Exam Modal */}
      {isExamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
          >
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-900">Thêm lịch thi</h3>
              <button onClick={() => setIsExamModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 transition-colors">
                <MoreHorizontal size={20} />
              </button>
            </div>
            <form onSubmit={handleAddExam} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Môn thi</label>
                  <select 
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    onChange={(e) => setExamData({...examData, subject_id: Number(e.target.value)})}
                  >
                    <option value="">Chọn môn thi</option>
                    {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2 relative" ref={examTeacherDropdownRef}>
                  <label className="text-sm font-semibold text-slate-700">Giáo viên coi thi</label>
                  <input 
                    type="text"
                    required={!examData.teacher_id}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    placeholder="Chọn giáo viên"
                    value={isExamTeacherDropdownOpen ? examTeacherSearch : (teachers.find(t => t.id === examData.teacher_id)?.full_name || '')}
                    onChange={(e) => {
                      setExamTeacherSearch(e.target.value);
                      setIsExamTeacherDropdownOpen(true);
                      setExamData({...examData, teacher_id: undefined});
                    }}
                    onFocus={() => {
                      setIsExamTeacherDropdownOpen(true);
                      setExamTeacherSearch('');
                    }}
                  />
                  {isExamTeacherDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                      {(() => {
                        const selectedSubject = subjects.find(s => s.id === examData.subject_id);
                        const assignedTeacherIds = selectedSubject ? [selectedSubject.teacher_id_1, selectedSubject.teacher_id_2].filter(Boolean) : [];
                        
                        const assignedTeachers = teachers.filter(t => assignedTeacherIds.includes(t.id) && t.full_name.toLowerCase().includes(examTeacherSearch.toLowerCase()));
                        const otherTeachers = teachers.filter(t => !assignedTeacherIds.includes(t.id) && t.full_name.toLowerCase().includes(examTeacherSearch.toLowerCase()));

                        return (
                          <>
                            {assignedTeachers.length > 0 && (
                              <div className="p-2">
                                <div className="text-xs font-bold text-brand-600 mb-1 px-2 uppercase">Giáo viên phụ trách</div>
                                {assignedTeachers.map(t => (
                                  <div 
                                    key={t.id}
                                    className="px-4 py-2 hover:bg-slate-50 cursor-pointer rounded-lg text-sm"
                                    onClick={() => {
                                      setExamData({...examData, teacher_id: t.id});
                                      setIsExamTeacherDropdownOpen(false);
                                    }}
                                  >
                                    {t.full_name}
                                  </div>
                                ))}
                              </div>
                            )}
                            {otherTeachers.length > 0 && (
                              <div className="p-2 border-t border-slate-100">
                                <div className="text-xs font-bold text-slate-400 mb-1 px-2 uppercase">Giáo viên khác</div>
                                {otherTeachers.map(t => (
                                  <div 
                                    key={t.id}
                                    className="px-4 py-2 hover:bg-slate-50 cursor-pointer rounded-lg text-sm"
                                    onClick={() => {
                                      setExamData({...examData, teacher_id: t.id});
                                      setIsExamTeacherDropdownOpen(false);
                                    }}
                                  >
                                    {t.full_name}
                                  </div>
                                ))}
                              </div>
                            )}
                            {assignedTeachers.length === 0 && otherTeachers.length === 0 && (
                              <div className="p-4 text-center text-sm text-slate-500">Không tìm thấy giáo viên</div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Phòng thi</label>
                  <input 
                    required
                    type="text"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    onChange={(e) => setExamData({...examData, room: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ngày thi</label>
                  <input 
                    required
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    onChange={(e) => setExamData({...examData, date: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tiết bắt đầu</label>
                  <input 
                    required
                    type="number"
                    min="1" max="10"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={examData.start_period}
                    onChange={(e) => {
                      const newStart = Number(e.target.value);
                      const maxPeriods = newStart <= 5 ? 6 - newStart : 11 - newStart;
                      setExamData({
                        ...examData, 
                        start_period: newStart,
                        num_periods: Math.min(examData.num_periods || 5, maxPeriods)
                      });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Số tiết thi</label>
                  <input 
                    required
                    type="number"
                    min="1" max={examData.start_period ? (examData.start_period <= 5 ? 6 - examData.start_period : 11 - examData.start_period) : 5}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20"
                    value={examData.num_periods}
                    onChange={(e) => setExamData({...examData, num_periods: Number(e.target.value)})}
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setIsExamModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="px-8 py-2.5 bg-yellow-500 text-white rounded-xl text-sm font-bold hover:bg-yellow-600 shadow-lg shadow-yellow-500/20"
                >
                  Lưu lịch thi
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Xác nhận xóa</h3>
              <p className="text-slate-500 text-sm mb-8">
                Bạn có chắc chắn muốn xóa buổi học này?
                {scheduleToDelete?.combined_class_ids && JSON.parse(scheduleToDelete.combined_class_ids).length > 1 && (
                  <span className="block mt-2 font-medium text-rose-600">
                    Lưu ý: Buổi học này đang học ghép. Xóa sẽ ảnh hưởng đến tất cả các lớp học chung.
                  </span>
                )}
                <br />Hành động này không thể hoàn tác.
              </p>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Hủy bỏ
                </button>
                <button 
                  onClick={confirmDeleteSchedule}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/20 transition-all"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Context Menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-[100] bg-white rounded-xl shadow-xl border border-slate-200 py-2 min-w-[160px] overflow-hidden"
          >
            {contextMenu.schedule && (
              <button
                onClick={handleCopy}
                className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
              >
                <Copy size={14} className="text-brand-600" />
                Sao chép buổi học
              </button>
            )}
            <button
              disabled={!copiedSchedule}
              onClick={handlePaste}
              className={cn(
                "w-full px-4 py-2 text-left text-sm flex items-center gap-2 transition-colors",
                copiedSchedule ? "text-slate-700 hover:bg-slate-50" : "text-slate-300 cursor-not-allowed"
              )}
            >
              <Plus size={14} className={copiedSchedule ? "text-brand-600" : "text-slate-300"} />
              Dán buổi học
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
