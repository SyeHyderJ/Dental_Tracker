import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import AppShell from '../components/AppShell';
import { Spinner, ErrorBanner, SuccessBanner, EmptyState, Field, Sheet } from '../components/ui';
import { Plus, Trash2, Edit2, Pill, Calendar } from 'lucide-react';

interface Medication {
  id: string;
  user_id: string;
  name: string;
  dose?: string | null;
  schedule?: string | null;
  reason?: string | null;
  active: boolean;
  created_at: string;
}

export default function Medications() {
  const { user } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingMedication, setEditingMedication] = useState<Medication | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    dose: '',
    schedule: '',
    reason: '',
    active: true,
  });
  const [submitting, setSubmitting] = useState(false);

  // Fetch medications
  useEffect(() => {
    if (user) {
      const fetchMedications = async () => {
        try {
          setLoading(true);
          const { data, error } = await supabase
            .from('medications')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
          if (error) throw error;
          setMedications(data || []);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      };
      fetchMedications();
    }
  }, [user]);

  const openSheet = (medication?: Medication) => {
    if (medication) {
      setEditingMedication(medication);
      setFormData({
        name: medication.name,
        dose: medication.dose || '',
        schedule: medication.schedule || '',
        reason: medication.reason || '',
        active: medication.active,
      });
    } else {
      setEditingMedication(null);
      setFormData({ name: '', dose: '', schedule: '', reason: '', active: true });
    }
  };

  const closeSheet = () => {
    setEditingMedication(null);
    setFormData({ name: '', dose: '', schedule: '', reason: '', active: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !formData.name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      if (editingMedication) {
        const { error } = await supabase
          .from('medications')
          .update({
            name: formData.name,
            dose: formData.dose || null,
            schedule: formData.schedule || null,
            reason: formData.reason || null,
            active: formData.active,
          })
          .eq('id', editingMedication.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setSuccess('Medication updated');
      } else {
        const { error } = await supabase.from('medications').insert({
          user_id: user.id,
          name: formData.name,
          dose: formData.dose || null,
          schedule: formData.schedule || null,
          reason: formData.reason || null,
          active: formData.active,
        });
        if (error) throw error;
        setSuccess('Medication added');
      }
      closeSheet();
      // Refresh
      const { data } = await supabase
        .from('medications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setMedications(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this medication record?')) return;
    setError(null);
    try {
      const { error } = await supabase.from('medications').delete().eq('id', id).eq('user_id', user?.id);
      if (error) throw error;
      setSuccess('Medication deleted');
      setMedications(prev => prev.filter(m => m.id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <Spinner />;
  if (error && medications.length === 0) return <ErrorBanner>{error}</ErrorBanner>;

  return (
    <AppShell title="Medications" subtitle="Track your current and past medications" active="records">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      <div className="space-y-5">
        {/* Add Medication Button */}
        <button
          type="button"
          onClick={() => openSheet()}
          className="surface-card w-full flex items-center justify-center gap-2 p-4 hover:bg-surface-container-low transition-colors group"
        >
          <span className="rounded-2xl p-2 bg-medication-soft text-medication">
            <Plus className="h-5 w-5" />
          </span>
          <span className="font-semibold text-ink">Add Medication</span>
        </button>

        {/* Medications List */}
        {medications.length === 0 ? (
          <EmptyState
            title="No medications recorded"
            body="Add your first medication to keep your health records complete and shareable with providers."
            action={
              <button type="button" onClick={() => openSheet()} className="btn-primary">
                Add Medication
              </button>
            }
          />
        ) : (
          <div className="space-y-3" role="list" aria-label="Medication records">
            {medications.map((medication) => (
              <article
                key={medication.id}
                className={`surface-card p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 ${!medication.active ? 'opacity-60' : ''}`}
                role="listitem"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-ink truncate">{medication.name}</h3>
                        {medication.dose && (
                          <span className="px-2 py-0.5 text-xs font-medium bg-surface-container-low text-slate rounded-full">
                            {medication.dose}
                          </span>
                        )}
                        {!medication.active && (
                          <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate rounded-full">
                            Inactive
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate mt-1">
                        Added {new Date(medication.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium shrink-0 ${medication.active ? 'bg-healthy-soft text-healthy' : 'bg-slate-100 text-slate'}`}>
                      {medication.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  {medication.schedule && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        <span className="font-medium">Schedule:</span> {medication.schedule}
                      </span>
                    </div>
                  )}
                  {medication.reason && (
                    <p className="mt-2 text-sm text-slate line-clamp-2">
                      <span className="font-medium">Reason:</span> {medication.reason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                  <button
                    type="button"
                    onClick={() => openSheet(medication)}
                    className="btn-secondary p-2 h-9" aria-label={`Edit ${medication.name}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(medication.id)}
                    className="btn-secondary p-2 h-9 text-destructive hover:bg-destructive/10" aria-label={`Delete ${medication.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Provider Access Note */}
        <div className="surface-card p-4 border-l-4 border-primary">
          <div className="flex items-start gap-3">
            <Pill className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-ink">Provider Access</h4>
              <p className="text-sm text-slate mt-1">
                Connected providers can view your medication list. Only approved providers with an active connection
                can see this information.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet title={editingMedication ? 'Edit Medication' : 'Add Medication'} onClose={closeSheet}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="name" label="Medication Name *">
            <input
              type="text"
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Lisinopril, Metformin, Amoxicillin"
              className="field-input"
              required
              maxLength={100}
              autoFocus
            />
          </Field>

          <Field id="dose" label="Dose">
            <input
              type="text"
              id="dose"
              value={formData.dose}
              onChange={(e) => setFormData({ ...formData, dose: e.target.value })}
              placeholder="e.g., 10mg, 500mg, 1 tablet"
              className="field-input"
              maxLength={50}
            />
          </Field>

          <Field id="schedule" label="Schedule">
            <input
              type="text"
              id="schedule"
              value={formData.schedule}
              onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
              placeholder="e.g., Once daily, Twice daily, Every 8 hours"
              className="field-input"
              maxLength={100}
            />
          </Field>

          <Field id="reason" label="Reason for Taking">
            <input
              type="text"
              id="reason"
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              placeholder="e.g., High blood pressure, Diabetes, Infection"
              className="field-input"
              maxLength={200}
            />
          </Field>

          <Field id="active" label="Status">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span className="text-sm text-ink">Active medication</span>
              </label>
            </div>
          </Field>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={closeSheet}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={submitting || !formData.name.trim()}
            >
              {submitting ? 'Saving...' : editingMedication ? 'Update' : 'Add'}
            </button>
          </div>
        </form>
      </Sheet>
    </AppShell>
  );
}