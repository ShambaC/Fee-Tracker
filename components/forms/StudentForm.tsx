import React, { useState } from 'react';
import { Location } from '../../types';
import { Header } from '../Layout';

const inputClass = "w-full bg-white dark:bg-stone-900 p-4 rounded-xl border border-blue-200 dark:border-stone-700 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-orange-500 text-lg dark:text-white";
const labelClass = "text-sm font-bold text-slate-700 dark:text-stone-300";

// Add or edit a student. Changing the location transfers the student.
const StudentForm: React.FC<{
  title: string;
  locations: Location[];
  initialName?: string;
  initialFee: number;
  initialLocationId: string;
  onSave: (name: string, fee: number, locationId: string) => void;
  onBack: () => void;
}> = ({ title, locations, initialName = '', initialFee, initialLocationId, onSave, onBack }) => {
  const [name, setName] = useState(initialName);
  const [fee, setFee] = useState(String(initialFee));
  const [locationId, setLocationId] = useState(initialLocationId);

  const trimmedName = name.trim();
  const feeValue = Number(fee);
  const feeValid = fee.trim() !== '' && Number.isFinite(feeValue) && feeValue > 0;
  const isValid = trimmedName !== '' && feeValid;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-blue-50 dark:bg-stone-950 animate-slide-in-up">
      <Header title={title} onBack={onBack} />
      <form
        className="flex-1 overflow-y-auto hide-scrollbar overscroll-contain p-4 space-y-6"
        onSubmit={(e) => { e.preventDefault(); if (isValid) onSave(trimmedName, feeValue, locationId); }}
      >
        <div className="space-y-2">
          <label htmlFor="student-name" className={labelClass}>Student Name</label>
          <input
            id="student-name"
            autoFocus={!initialName}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="student-fee" className={labelClass}>Default Fee (₹)</label>
          <input
            id="student-fee"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            className={inputClass}
          />
          {!feeValid && (
            <p className="text-sm text-red-500">Enter a fee greater than 0.</p>
          )}
        </div>
        <div className="space-y-2">
          <label htmlFor="student-location" className={labelClass}>Location</label>
          <select
            id="student-location"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className={inputClass}
          >
            {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {initialName && locationId !== initialLocationId && (
            <p className="text-sm text-slate-500 dark:text-stone-400">
              Student will move to this location. Payment history moves with them.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isValid}
          className="w-full bg-blue-800 dark:bg-orange-600 text-white py-4 rounded-xl font-bold shadow-lg hover:bg-blue-900 disabled:opacity-50 mt-8"
        >
          Save
        </button>
      </form>
    </div>
  );
};

export default StudentForm;
