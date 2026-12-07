import React, { useState, useEffect, useRef, useCallback } from 'react';
import './index.css';
import { App as CapacitorApp } from '@capacitor/app';

import { AppData, Location, Student, Payment, ViewState, FALLBACK_FEE } from './types';
import { loadData, saveData, loadTheme, saveTheme } from './services/storage';
import ConfirmModal from './components/modals/ConfirmModal';
import Toast from './components/modals/Toast';
import Dashboard from './components/views/Dashboard';
import StudentList from './components/views/StudentList';
import StudentDetail from './components/views/StudentDetail';
import StudentForm from './components/forms/StudentForm';
import AddLocationForm from './components/forms/AddLocationForm';
import SettingsView from './components/views/SettingsView';

// --- Main App Component ---

const App: React.FC = () => {
  const [data, setData] = useState<AppData>({ locations: [], students: [], payments: [] });
  const [theme, setTheme] = useState<'light'|'dark'>('light');
  const [loaded, setLoaded] = useState(false);
  // False when stored data could not be read: never overwrite it with seed/empty data.
  const canSave = useRef(false);

  // Navigation State
  const [viewState, setViewState] = useState<ViewState>({
    current: 'dashboard',
    history: []
  });

  // Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    onConfirm: () => void;
    variant?: 'danger' | 'warning';
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  const [toast, setToast] = useState<{
    isOpen: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({ isOpen: false, message: '', type: 'success' });

  // Date State
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());

  // Students picked by long-press in the location list
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const globalFee = data.settings?.defaultFee ?? FALLBACK_FEE;

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ isOpen: true, message, type });
  };
  const closeToast = useCallback(() => setToast(prev => ({ ...prev, isOpen: false })), []);
  const closeConfirm = () => setConfirmModal(prev => ({ ...prev, isOpen: false }));

  // Load Data on Mount
  useEffect(() => {
    const initApp = async () => {
      try {
        setData(await loadData());
        canSave.current = true;
      } catch (e) {
        console.error('Failed to load data:', e);
        showToast('Could not read saved data. Changes will not be saved.', 'error');
      }
      setTheme(await loadTheme());
      setLoaded(true);
    };
    initApp();
  }, []);

  // Sync Theme to Document
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (loaded) {
      saveTheme(theme).catch(console.error);
    }
  }, [theme, loaded]);

  // Save Data on Change
  useEffect(() => {
    if (loaded && canSave.current) {
      saveData(data).catch(console.error);
    }
  }, [data, loaded]);

  const goBack = useCallback(() => {
    setViewState(prev => {
      if (prev.history.length === 0) return prev;
      const newHistory = [...prev.history];
      const lastView = newHistory.pop()!;
      return { ...prev, current: lastView, history: newHistory };
    });
  }, []);

  const navigateTo = (view: ViewState['current'], params: Partial<ViewState> = {}) => {
    setViewState(prev => ({
      ...prev,
      current: view,
      history: [...prev.history, prev.current],
      ...params
    }));
  };

  // Android hardware back: close modal, else go back a screen, else exit from the home screen.
  // The listener is registered once, so it reads the latest state through this ref.
  const backHandler = useRef(() => {});
  backHandler.current = () => {
    if (confirmModal.isOpen) closeConfirm();
    else if (selectedIds.length > 0) setSelectedIds([]);
    else if (viewState.history.length > 0) goBack();
    else CapacitorApp.exitApp();
  };

  // Leaving a screen ends selection mode
  useEffect(() => setSelectedIds([]), [viewState.current]);

  useEffect(() => {
    const listener = CapacitorApp.addListener('backButton', () => backHandler.current());
    return () => {
      listener.then(handle => handle.remove());
    };
  }, []);

  // Actions
  const handlePayment = (amount: number) => {
    if (!viewState.selectedStudentId) return;

    const newPayment: Payment = {
      id: crypto.randomUUID(),
      studentId: viewState.selectedStudentId,
      month: currentMonth,
      year: currentYear,
      amount: amount,
      datePaid: new Date().toISOString()
    };

    setData(prev => ({
      ...prev,
      payments: [...prev.payments, newPayment]
    }));
  };

  const handleUndoPayment = (paymentId: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Undo Payment',
      message: 'Remove this payment record? The student will show as unpaid for this month.',
      confirmText: 'Undo',
      variant: 'warning',
      onConfirm: () => {
        setData(prev => ({
          ...prev,
          payments: prev.payments.filter(p => p.id !== paymentId)
        }));
        closeConfirm();
      }
    });
  };

  const handleUpdateStudentFee = (newFee: number) => {
    if (!viewState.selectedStudentId) return;
    setData(prev => ({
      ...prev,
      students: prev.students.map(s =>
        s.id === viewState.selectedStudentId
          ? { ...s, defaultFee: newFee }
          : s
      )
    }));
  };

  const handleAddLocation = (name: string, color?: string) => {
    const newLoc: Location = { id: crypto.randomUUID(), name, color };
    setData(prev => ({
      ...prev,
      locations: [...prev.locations, newLoc]
    }));
    goBack();
  };

  const handleEditLocation = (name: string, color: string) => {
    setData(prev => ({
      ...prev,
      locations: prev.locations.map(l => l.id === viewState.selectedLocationId ? { ...l, name, color } : l)
    }));
    goBack();
  };

  const handleAddStudent = (name: string, fee: number, locationId: string) => {
    const newStudent: Student = {
      id: crypto.randomUUID(),
      name,
      locationId,
      joinedDate: new Date().toISOString(),
      isActive: true,
      defaultFee: fee
    };
    setData(prev => ({
      ...prev,
      students: [...prev.students, newStudent]
    }));
    goBack();
  };

  // Also handles transfer: payments key on studentId, so history moves with the student.
  const handleEditStudent = (name: string, fee: number, locationId: string) => {
    setData(prev => ({
      ...prev,
      students: prev.students.map(s =>
        s.id === viewState.selectedStudentId ? { ...s, name, defaultFee: fee, locationId } : s
      )
    }));
    // Going back from the student lands on their (new) location's list.
    setViewState(prev => ({ ...prev, selectedLocationId: locationId }));
    goBack();
  };

  const handleDeleteLocation = () => {
    if (!viewState.selectedLocationId) return;
    setConfirmModal({
      isOpen: true,
      title: 'Delete Location',
      message: 'Are you sure you want to delete this location? All associated students and their payment history will be permanently deleted.',
      confirmText: 'Delete',
      variant: 'danger',
      onConfirm: () => {
        const locId = viewState.selectedLocationId;
        setData(prev => {
          const studentsToDelete = prev.students.filter(s => s.locationId === locId);
          const studentIds = studentsToDelete.map(s => s.id);
          return {
            ...prev,
            locations: prev.locations.filter(l => l.id !== locId),
            students: prev.students.filter(s => s.locationId !== locId),
            payments: prev.payments.filter(p => !studentIds.includes(p.studentId))
          };
        });
        closeConfirm();
        goBack();
      }
    });
  };

  const handleDeleteStudent = () => {
    if (!viewState.selectedStudentId) return;
    setConfirmModal({
      isOpen: true,
      title: 'Remove Student',
      message: 'Are you sure you want to remove this student? They will be marked as inactive and won\'t appear in future months, but their payment history will be preserved.',
      confirmText: 'Remove',
      variant: 'warning',
      onConfirm: () => {
        setData(prev => ({
          ...prev,
          students: prev.students.map(s =>
            s.id === viewState.selectedStudentId
              ? { ...s, isActive: false }
              : s
          )
        }));
        closeConfirm();
        goBack();
      }
    });
  };

  const handleRemoveSelected = () => {
    const ids = selectedIds;
    setConfirmModal({
      isOpen: true,
      title: `Remove ${ids.length} ${ids.length === 1 ? 'Student' : 'Students'}`,
      message: "They will be marked as inactive and won't appear in future months, but their payment history will be preserved.",
      confirmText: 'Remove',
      variant: 'warning',
      onConfirm: () => {
        setData(prev => ({
          ...prev,
          students: prev.students.map(s => ids.includes(s.id) ? { ...s, isActive: false } : s)
        }));
        setSelectedIds([]);
        closeConfirm();
      }
    });
  };

  const handleImport = (newData: AppData) => {
    setConfirmModal({
      isOpen: true,
      title: 'Restore Backup',
      message: `Replace all current data with this backup (${newData.locations.length} locations, ${newData.students.length} students, ${newData.payments.length} payments)?`,
      confirmText: 'Restore',
      variant: 'danger',
      onConfirm: () => {
        // Backups from v1.6.x have no settings: keep the current ones.
        setData(prev => ({ ...newData, settings: newData.settings ?? prev.settings }));
        canSave.current = true;
        closeConfirm();
        showToast('Data imported successfully!', 'success');
        goBack();
      }
    });
  };

  const handleDefaultFeeChange = (fee: number) => {
    setData(prev => ({ ...prev, settings: { ...prev.settings, defaultFee: fee } }));
  };

  // derived state helpers
  const selectedLocation = data.locations.find(l => l.id === viewState.selectedLocationId);
  const locationStudents = data.students
    .filter(s => s.locationId === viewState.selectedLocationId && s.isActive)
    .sort((a, b) => a.name.localeCompare(b.name));
  const selectedStudent = data.students.find(s => s.id === viewState.selectedStudentId);
  const selectedStudentPayment = viewState.selectedStudentId
    ? data.payments.find(p => p.studentId === viewState.selectedStudentId && p.month === currentMonth && p.year === currentYear)
    : undefined;

  if (!loaded) return null;

  return (
    <div className="max-w-md mx-auto relative overflow-hidden bg-blue-50 dark:bg-stone-950 shadow-2xl min-h-screen transition-colors duration-500 bg-linear-to-br from-blue-50 to-indigo-100 dark:from-stone-950 dark:to-orange-950">
      {viewState.current === 'dashboard' && (
        <Dashboard
          key="dashboard"
          data={data}
          month={currentMonth}
          year={currentYear}
          onMonthChange={(m) => {
            if (m === 0 && currentMonth === 11) setCurrentYear(y => y + 1);
            if (m === 11 && currentMonth === 0) setCurrentYear(y => y - 1);
            setCurrentMonth(m);
          }}
          onLocationSelect={(id) => navigateTo('location_list', { selectedLocationId: id })}
          onSettings={() => navigateTo('settings')}
          onAddLocation={() => navigateTo('add_location')}
          isVisible={viewState.current === 'dashboard'}
        />
      )}

      {viewState.current === 'location_list' && selectedLocation && (
        <StudentList
          key="student_list"
          location={selectedLocation}
          students={locationStudents}
          payments={data.payments}
          month={currentMonth}
          year={currentYear}
          onBack={goBack}
          onSelectStudent={(id) => navigateTo('student_detail', { selectedStudentId: id })}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRemoveSelected={handleRemoveSelected}
          onAddStudent={() => navigateTo('add_student')}
          onEditLocation={() => navigateTo('edit_location')}
          onDeleteLocation={handleDeleteLocation}
        />
      )}

      {viewState.current === 'student_detail' && selectedStudent && (
        <StudentDetail
          key="student_detail"
          student={selectedStudent}
          locationName={data.locations.find(l => l.id === selectedStudent.locationId)?.name || ''}
          globalFee={globalFee}
          currentPayment={selectedStudentPayment}
          allPayments={data.payments}
          month={currentMonth}
          year={currentYear}
          onBack={goBack}
          onPayment={handlePayment}
          onUndo={handleUndoPayment}
          onUpdateDefaultFee={handleUpdateStudentFee}
          onEditStudent={() => navigateTo('edit_student')}
          onDeleteStudent={handleDeleteStudent}
        />
      )}

      {viewState.current === 'add_location' && (
        <AddLocationForm
           key="add_location"
           onSave={handleAddLocation}
           onBack={goBack}
        />
      )}

      {viewState.current === 'edit_location' && selectedLocation && (
        <AddLocationForm
           key="edit_location"
           title="Edit Location"
           initialName={selectedLocation.name}
           initialColor={selectedLocation.color}
           studentCount={locationStudents.length}
           onSave={handleEditLocation}
           onBack={goBack}
        />
      )}

      {viewState.current === 'add_student' && viewState.selectedLocationId && (
        <StudentForm
           key="add_student"
           title="Add Student"
           locations={data.locations}
           initialFee={globalFee}
           initialLocationId={viewState.selectedLocationId}
           onSave={handleAddStudent}
           onBack={goBack}
        />
      )}

      {viewState.current === 'edit_student' && selectedStudent && (
        <StudentForm
           key="edit_student"
           title="Edit Student"
           locations={data.locations}
           initialName={selectedStudent.name}
           initialFee={selectedStudent.defaultFee ?? globalFee}
           initialLocationId={selectedStudent.locationId}
           onSave={handleEditStudent}
           onBack={goBack}
        />
      )}

      {viewState.current === 'settings' && (
        <SettingsView
          key="settings"
          data={data}
          defaultFee={globalFee}
          onDefaultFeeChange={handleDefaultFeeChange}
          onImport={handleImport}
          onBack={goBack}
          theme={theme}
          onToggleTheme={() => setTheme(t => t === 'light' ? 'dark' : 'light')}
          onShowToast={showToast}
        />
      )}

      {/* Global Modals */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        onConfirm={confirmModal.onConfirm}
        onCancel={closeConfirm}
        variant={confirmModal.variant}
      />

      <Toast
        isOpen={toast.isOpen}
        message={toast.message}
        type={toast.type}
        onClose={closeToast}
      />
    </div>
  );
};

export default App;
