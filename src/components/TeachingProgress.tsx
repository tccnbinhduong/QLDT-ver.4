import React, { useState, useEffect, useMemo } from 'react';
import { Filter, Edit2, CheckCircle2, Clock, Calendar, BookOpen, Save, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'react-hot-toast';
import { ClassInfo, Subject, Teacher, Schedule, ClassSubjectProgress } from '../types';
import { cn } from '../lib/utils';

export default function TeachingProgress() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [progressData, setProgressData] = useState<ClassSubjectProgress[]>([]);
  
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<number | null>(null);
  
  const [editForm, setEditForm] = useState<Partial<ClassSubjectProgress>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [classesRes, subjectsRes, teachersRes, schedulesRes, progressRes] = await Promise.all([
        fetch('/api/classes'),
        fetch('/api/subjects'),
        fetch('/api/teachers'),
        fetch('/api/schedules'),
        fetch('/api/class-subject-progress')
      ]);
      
      const [classesData, subjectsData, teachersData, schedulesData, progressData] = await Promise.all([
        classesRes.json(),
        subjectsRes.json(),
        teachersRes.json(),
        schedulesRes.json(),
        progressRes.json()
      ]);

      setClasses(classesData);
      setSubjects(subjectsData);
      setTeachers(teachersData);
      setSchedules(schedulesData);
      setProgressData(progressData);
      
      if (classesData.length > 0 && !selectedClassId) {
        setSelectedClassId(classesData[0].id);
      }
    } catch (error) {
      toast.error('Lỗi khi tải dữ liệu');
    }
  };

  const selectedClass = useMemo(() => {
    return classes.find(c => c.id === selectedClassId);
  }, [classes, selectedClassId]);

  const classSubjects = useMemo(() => {
    if (!selectedClass) return [];

    return subjects.filter(s => {
      if (s.department === '6 môn chung') return true;
      if (!['Văn hóa', '6 môn chung', 'Văn hóa 8 môn'].includes(s.department)) {
        return s.department === selectedClass.department;
      }
      if (selectedClass.system === '4 môn') return s.department === 'Văn hóa';
      if (selectedClass.system === '8 môn') return s.department === 'Văn hóa 8 môn';
      if (selectedClass.system === 'TN THPT') return false;
      return false;
    });
  }, [subjects, selectedClass]);

  const getSubjectProgress = (subjectId: number) => {
    if (!selectedClassId) return null;
    
    // Find manual progress if any
    const manualProgress = progressData.find(p => p.class_id === selectedClassId && p.subject_id === subjectId);
    
    // Calculate from schedules
    // We need to find schedules for this class AND this subject
    // Note: for combined classes, the schedule might have a different class_id but includes this class in combined_class_ids
    const subjectSchedules = schedules.filter(s => {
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

    // Sort schedules by date
    const sortedSchedules = [...subjectSchedules].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    // Taught periods: schedules with status 'Đã học'
    const taughtPeriods = subjectSchedules
      .filter(s => s.status === 'Đã học')
      .reduce((sum, s) => sum + s.num_periods, 0);

    // Find teachers who taught this class
    const teacherIds = Array.from(new Set(subjectSchedules.map(s => s.teacher_id)));
    const teacherNames = teacherIds.map(id => teachers.find(t => t.id === id)?.full_name).filter(Boolean).join(', ');

    // Start date, end date, exam date
    const startDate = sortedSchedules.length > 0 ? sortedSchedules[0].date : null;
    const endDate = sortedSchedules.length > 0 ? sortedSchedules[sortedSchedules.length - 1].date : null;
    const examSchedule = sortedSchedules.find(s => s.is_exam);
    const examDate = examSchedule ? examSchedule.date : null;

    const subject = subjects.find(s => s.id === subjectId);
    const isNightClass = selectedClass?.shift === 'Tối';
    const totalPeriods = isNightClass ? subject?.total_lessons_night || 0 : subject?.total_lessons_day || 0;

    // Determine automatic status
    let autoStatus = 'Sắp học';
    if (taughtPeriods > 0 && taughtPeriods < totalPeriods) {
      autoStatus = 'Đang học';
    } else if (taughtPeriods >= totalPeriods && totalPeriods > 0) {
      autoStatus = 'Đã học';
    }

    // Apply manual overrides if status is not 'Tự động'
    const isManual = manualProgress && manualProgress.status !== 'Tự động';
    const finalStatus = isManual ? manualProgress.status : autoStatus;
    const finalStartDate = manualProgress?.manual_start_date || startDate;
    const finalEndDate = manualProgress?.manual_end_date || endDate;
    const finalExamDate = manualProgress?.manual_exam_date || examDate;
    const finalTaughtPeriods = manualProgress?.manual_taught_periods !== undefined && manualProgress.manual_taught_periods !== null 
      ? manualProgress.manual_taught_periods 
      : taughtPeriods;

    return {
      teacherNames: teacherNames || 'Chưa phân công',
      startDate: finalStartDate,
      endDate: finalEndDate,
      examDate: finalExamDate,
      taughtPeriods: finalTaughtPeriods,
      totalPeriods,
      status: finalStatus,
      isManual,
      manualProgress
    };
  };

  const progressList = useMemo(() => {
    const list = classSubjects.map(subject => {
      const prog = getSubjectProgress(subject.id!);
      return {
        subject,
        ...prog
      };
    });

    return list.sort((a, b) => {
      const getStatusWeight = (status: string) => {
        if (status === 'Đang học') return 1;
        if (status === 'Sắp học') return 2;
        if (status === 'Đã học') return 3;
        return 4;
      };
      
      const weightA = getStatusWeight(a.status);
      const weightB = getStatusWeight(b.status);
      
      if (weightA !== weightB) {
        return weightA - weightB;
      }
      
      // If same status, sort by subject name
      return a.subject.name.localeCompare(b.subject.name);
    });
  }, [classSubjects, schedules, progressData, teachers, selectedClassId]);

  // Summary stats
  const stats = useMemo(() => {
    const total = progressList.length;
    const inProgress = progressList.filter(p => p.status === 'Đang học').length;
    const completed = progressList.filter(p => p.status === 'Đã học').length;
    const upcoming = progressList.filter(p => p.status === 'Sắp học').length;

    return { total, inProgress, completed, upcoming };
  }, [progressList]);

  const handleEditClick = (subjectId: number, currentProg: any) => {
    setEditingSubjectId(subjectId);
    setEditForm({
      status: currentProg.manualProgress?.status || 'Tự động',
      manual_start_date: currentProg.startDate || '',
      manual_end_date: currentProg.endDate || '',
      manual_exam_date: currentProg.examDate || '',
      manual_taught_periods: currentProg.taughtPeriods || 0
    });
  };

  const handleSaveEdit = async (subjectId: number) => {
    if (!selectedClassId) return;

    try {
      await fetch('/api/class-subject-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_id: selectedClassId,
          subject_id: subjectId,
          status: editForm.status,
          manual_start_date: editForm.manual_start_date || null,
          manual_end_date: editForm.manual_end_date || null,
          manual_exam_date: editForm.manual_exam_date || null,
          manual_taught_periods: editForm.manual_taught_periods !== undefined ? Number(editForm.manual_taught_periods) : null
        })
      });
      
      toast.success('Cập nhật thành công');
      setEditingSubjectId(null);
      fetchData();
    } catch (error) {
      toast.error('Lỗi khi cập nhật');
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '--/--/----';
    const d = new Date(dateStr);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Đã học': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Đang học': return 'bg-sky-100 text-sky-700 border-sky-200';
      case 'Sắp học': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-50 text-brand-600 rounded-xl">
            <Filter size={20} />
          </div>
          <h2 className="font-bold text-slate-800">Bộ lọc</h2>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <select 
            className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-500/20 min-w-[200px]"
            value={selectedClassId || ''}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
          >
            <option value="">Chọn lớp học...</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name} - {c.department}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
            <BookOpen size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Tổng số môn</p>
            <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-sky-100 flex items-center justify-center text-sky-600">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Đang học</p>
            <p className="text-2xl font-bold text-slate-900">{stats.inProgress}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Đã học</p>
            <p className="text-2xl font-bold text-slate-900">{stats.completed}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
            <Calendar size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Sắp học</p>
            <p className="text-2xl font-bold text-slate-900">{stats.upcoming}</p>
          </div>
        </div>
      </div>

      {/* Progress Table */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm text-slate-600">Tên môn</th>
                <th className="p-4 font-semibold text-sm text-slate-600">Giáo viên</th>
                <th className="p-4 font-semibold text-sm text-slate-600">Thời gian</th>
                <th className="p-4 font-semibold text-sm text-slate-600">Tiến độ</th>
                <th className="p-4 font-semibold text-sm text-slate-600">Trạng thái</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {progressList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Không có dữ liệu môn học cho lớp này
                  </td>
                </tr>
              ) : (
                progressList.map((prog) => {
                  const isEditing = editingSubjectId === prog.subject.id;
                  const isVanHoa8Mon = prog.subject.department === 'Văn hóa 8 môn';

                  return (
                    <tr key={prog.subject.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4">
                        <div className="font-medium text-slate-900">{prog.subject.name}</div>
                        <div className="text-xs text-slate-500">{prog.subject.code}</div>
                      </td>
                      <td className="p-4 text-sm text-slate-700">
                        {prog.teacherNames}
                      </td>
                      <td className="p-4">
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500 w-12">Bắt đầu:</span>
                              <input 
                                type="date" 
                                className="px-2 py-1 text-xs border border-slate-200 rounded"
                                value={editForm.manual_start_date || ''}
                                onChange={e => setEditForm({...editForm, manual_start_date: e.target.value})}
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500 w-12">Kết thúc:</span>
                              <input 
                                type="date" 
                                className="px-2 py-1 text-xs border border-slate-200 rounded"
                                value={editForm.manual_end_date || ''}
                                onChange={e => setEditForm({...editForm, manual_end_date: e.target.value})}
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500 w-12">Thi:</span>
                              <input 
                                type="date" 
                                className="px-2 py-1 text-xs border border-slate-200 rounded"
                                value={editForm.manual_exam_date || ''}
                                onChange={e => setEditForm({...editForm, manual_exam_date: e.target.value})}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1 text-xs text-slate-600">
                            <div><span className="text-slate-400">BĐ:</span> {formatDate(prog.startDate)}</div>
                            <div><span className="text-slate-400">KT:</span> {formatDate(prog.endDate)}</div>
                            <div><span className="text-slate-400">Thi:</span> {formatDate(prog.examDate)}</div>
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input 
                              type="number" 
                              className="w-16 px-2 py-1 text-sm border border-slate-200 rounded"
                              value={editForm.manual_taught_periods ?? ''}
                              onChange={e => setEditForm({...editForm, manual_taught_periods: Number(e.target.value)})}
                            />
                            <span className="text-sm text-slate-500">
                              / {isVanHoa8Mon ? '--' : prog.totalPeriods}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="text-sm font-medium text-slate-700">
                              {prog.taughtPeriods} {isVanHoa8Mon ? 'tiết' : `/ ${prog.totalPeriods}`}
                            </div>
                            {!isVanHoa8Mon && prog.totalPeriods > 0 && (
                              <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                  className={cn(
                                    "h-full rounded-full",
                                    prog.taughtPeriods >= prog.totalPeriods ? "bg-emerald-500" : "bg-brand-500"
                                  )}
                                  style={{ width: `${Math.min(100, (prog.taughtPeriods / prog.totalPeriods) * 100)}%` }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        {isEditing ? (
                          <select 
                            className="px-2 py-1 text-sm border border-slate-200 rounded outline-none"
                            value={editForm.status}
                            onChange={e => setEditForm({...editForm, status: e.target.value as any})}
                          >
                            <option value="Tự động">Tự động</option>
                            <option value="Sắp học">Sắp học</option>
                            <option value="Đang học">Đang học</option>
                            <option value="Đã học">Đã học</option>
                          </select>
                        ) : (
                          <span className={cn(
                            "px-3 py-1 rounded-full text-xs font-medium border",
                            getStatusColor(prog.status)
                          )}>
                            {prog.status}
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => handleSaveEdit(prog.subject.id!)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Lưu"
                            >
                              <Save size={18} />
                            </button>
                            <button 
                              onClick={() => setEditingSubjectId(null)}
                              className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Hủy"
                            >
                              <X size={18} />
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => handleEditClick(prog.subject.id!, prog)}
                            className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                            title="Chỉnh sửa"
                          >
                            <Edit2 size={18} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
