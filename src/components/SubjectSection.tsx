import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  FileSpreadsheet, 
  Trash2, 
  X, 
  Save, 
  Loader2,
  Filter,
  Edit,
  Info
} from 'lucide-react';
import { Subject, Teacher, DEPARTMENTS } from '../types';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';

export default function SubjectSection() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const [formData, setFormData] = useState<Subject>({
    code: '',
    name: '',
    department: DEPARTMENTS[0],
    total_lessons_day: 0,
    total_lessons_night: 0,
    is_general: false,
    teacher_id_1: undefined,
    teacher_id_2: undefined
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [subRes, teachRes] = await Promise.all([
        fetch('/api/subjects'),
        fetch('/api/teachers')
      ]);
      const subData = await subRes.json();
      const teachData = await teachRes.json();
      setSubjects(subData);
      setTeachers(teachData);
    } catch (err) {
      toast.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingSubject ? 'PUT' : 'POST';
      const url = editingSubject ? `/api/subjects/${editingSubject.id}` : '/api/subjects';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        toast.success(editingSubject ? 'Cập nhật môn học thành công' : 'Thêm môn học thành công');
        setIsModalOpen(false);
        setEditingSubject(null);
        setFormData({
          code: '',
          name: '',
          department: DEPARTMENTS[0],
          total_lessons_day: 0,
          total_lessons_night: 0,
          is_general: false,
          teacher_id_1: undefined,
          teacher_id_2: undefined
        });
        fetchData();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Có lỗi xảy ra');
      }
    } catch (err) {
      toast.error('Có lỗi xảy ra');
    }
  };

  const handleDelete = (subject: Subject) => {
    setSubjectToDelete(subject);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!subjectToDelete?.id) return;
    try {
      const res = await fetch(`/api/subjects/${subjectToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Xóa thành công');
        setIsDeleteModalOpen(false);
        setSubjectToDelete(null);
        fetchData();
      }
    } catch (err) {
      toast.error('Không thể xóa');
    }
  };

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormData(subject);
    setIsModalOpen(true);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws) as any[];

      for (const row of data) {
        // Find teacher IDs by name if provided
        const findTeacherId = (name: string) => {
          if (!name) return undefined;
          const teacher = teachers.find(t => t.full_name.toLowerCase().includes(name.toLowerCase()));
          return teacher?.id;
        };

        await fetch('/api/subjects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: row['Mã môn học'] || row['Mã môn'] || row['Mã'] || '',
            name: row['Tên môn'] || row['Tên môn học'] || '',
            department: row['Ngành'] || row['Khoa'] || DEPARTMENTS[0],
            total_lessons_day: Number(row['Tổng số tiết (ban ngày)']) || Number(row['Tiết ngày']) || Number(row['Số tiết ngày']) || 0,
            total_lessons_night: Number(row['Tổng số tiết (tối)']) || Number(row['Tiết tối']) || Number(row['Số tiết tối']) || 0,
            is_general: row['Môn chung'] === 'x' || row['Môn chung'] === true || row['Môn chung (checkbox)'] === 'x' || row['Chung'] === 'x',
            teacher_id_1: findTeacherId(row['Giáo viên phụ trách 1'] || row['GV 1']),
            teacher_id_2: findTeacherId(row['Giáo viên phụ trách 2'] || row['GV 2'])
          })
        });
      }
      toast.success('Nhập dữ liệu thành công');
      fetchData();
    };
    reader.readAsBinaryString(file);
  };

  const filteredSubjects = subjects.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         s.code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = filterDept === '' || s.department === filterDept;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="flex flex-1 gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Tìm kiếm mã môn, tên môn..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="relative w-64">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <select
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all appearance-none"
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
            >
              <option value="">Tất cả ngành</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group">
            <button className="p-2 text-slate-400 hover:text-brand-600 transition-colors">
              <Info size={20} />
            </button>
            <div className="absolute top-full right-0 mt-2 w-64 p-4 bg-slate-900 text-white text-[11px] rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
              <p className="font-bold mb-2 border-b border-white/10 pb-1 uppercase tracking-wider">Cấu trúc file Excel:</p>
              <ul className="space-y-1 list-disc pl-3 opacity-80">
                <li>Mã môn học</li>
                <li>Tên môn</li>
                <li>Ngành (Đúng tên ngành)</li>
                <li>Tổng số tiết (ban ngày)</li>
                <li>Tổng số tiết (tối)</li>
                <li>Môn chung (Nhập 'x' nếu đúng)</li>
                <li>Giáo viên phụ trách 1 (Tên GV)</li>
                <li>Giáo viên phụ trách 2 (Tên GV)</li>
              </ul>
            </div>
          </div>
          <label className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-all">
            <FileSpreadsheet size={18} className="text-emerald-600" />
            Nhập file
            <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImport} />
          </label>
          <button 
            onClick={() => {
              setEditingSubject(null);
              setFormData({
                code: '',
                name: '',
                department: DEPARTMENTS[0],
                total_lessons_day: 0,
                total_lessons_night: 0,
                is_general: false,
                teacher_id_1: undefined,
                teacher_id_2: undefined
              });
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
          >
            <Plus size={18} />
            Thêm môn học
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Mã môn</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tên môn học</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ngành</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Số tiết (Ngày/Tối)</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Môn chung</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Giáo viên phụ trách</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-20 text-center">
                  <Loader2 className="animate-spin mx-auto text-brand-500" size={32} />
                </td>
              </tr>
            ) : filteredSubjects.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-20 text-center text-slate-400">
                  Không tìm thấy môn học nào
                </td>
              </tr>
            ) : (
              filteredSubjects.map((subject) => (
                <tr key={subject.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-4 py-4 text-sm font-mono text-slate-500">{subject.code}</td>
                  <td className="px-4 py-4 text-sm font-semibold text-slate-900">{subject.name}</td>
                  <td className="px-4 py-4 text-sm text-slate-600">{subject.department}</td>
                  <td className="px-4 py-4 text-sm">
                    <span className="text-slate-900 font-medium">{subject.total_lessons_day}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="text-slate-600">{subject.total_lessons_night}</span>
                  </td>
                  <td className="px-4 py-4">
                    {subject.is_general && (
                      <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 text-[10px] font-bold uppercase">Chung</span>
                    )}
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-600">
                    {subject.teacher_id_1 ? teachers.find(t => t.id === subject.teacher_id_1)?.full_name : '-'}
                    {subject.teacher_id_2 ? `, ${teachers.find(t => t.id === subject.teacher_id_2)?.full_name}` : ''}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEdit(subject)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-all"
                      >
                        <Edit size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(subject)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-900">
                {editingSubject ? 'Sửa thông tin môn học' : 'Thêm môn học mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Mã môn học</label>
                  <input 
                    required
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.code}
                    onChange={(e) => setFormData({...formData, code: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tên môn học</label>
                  <input 
                    required
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ngành</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.department}
                    onChange={(e) => setFormData({...formData, department: e.target.value})}
                  >
                    {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-4 pt-8">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      checked={formData.is_general}
                      onChange={(e) => setFormData({...formData, is_general: e.target.checked})}
                    />
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">Môn chung</span>
                  </label>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tổng tiết (Ban ngày)</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.total_lessons_day}
                    onChange={(e) => setFormData({...formData, total_lessons_day: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tổng tiết (Buổi tối)</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.total_lessons_night}
                    onChange={(e) => setFormData({...formData, total_lessons_night: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Giáo viên phụ trách 1</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.teacher_id_1 || ''}
                    onChange={(e) => setFormData({...formData, teacher_id_1: e.target.value ? Number(e.target.value) : undefined})}
                  >
                    <option value="">Chọn giáo viên</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Giáo viên phụ trách 2</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.teacher_id_2 || ''}
                    onChange={(e) => setFormData({...formData, teacher_id_2: e.target.value ? Number(e.target.value) : undefined})}
                  >
                    <option value="">Chọn giáo viên</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-all"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="flex items-center gap-2 px-8 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-bold hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
                >
                  <Save size={18} />
                  Lưu môn học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Xác nhận xóa</h3>
              <p className="text-slate-500 text-sm mb-8">
                Bạn có chắc chắn muốn xóa môn học <span className="font-bold text-slate-900">{subjectToDelete?.name}</span>? 
                Hành động này không thể hoàn tác.
              </p>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Hủy bỏ
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/20 transition-all"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
