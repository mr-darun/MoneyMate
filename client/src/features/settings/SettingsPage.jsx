import { useCallback, useEffect, useState } from 'react';
import { Sun, Moon, Shield, User, Sliders, Tag, Plus, Trash2, LogOut } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/Skeleton';
import { userService, settingsService, categoryService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';

export function SettingsPage() {
  const { user, setUser, isAuthenticated, logoutAll } = useAuth();
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    currency: user?.currency || 'USD',
    timezone: user?.timezone || 'UTC',
    monthStartDay: String(user?.monthStartDay || 1),
    saveAiHistory: user?.aiPrivacy?.saveHistory !== false,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState({ name: '', type: 'expense', color: '#10B981' });

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        email: user.email || '',
        currency: user.currency || 'USD',
        timezone: user.timezone || 'UTC',
        monthStartDay: String(user.monthStartDay || 1),
        saveAiHistory: user.aiPrivacy?.saveHistory !== false,
      });
    }
  }, [user]);

  const loadCategories = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const list = await categoryService.list({ includeArchived: false });
      setCategories(list);
    } catch {
      // Handled gracefully
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await userService.updateProfile({
        name: profile.name.trim(),
        currency: profile.currency,
        timezone: profile.timezone,
        monthStartDay: Number(profile.monthStartDay),
      });
      await settingsService.update({ aiPrivacy: { saveHistory: profile.saveAiHistory } });
      setUser?.({ ...updated, aiPrivacy: { saveHistory: profile.saveAiHistory } });
      addToast({ variant: 'success', title: 'Preferences updated' });
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not update profile', description: err?.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (!passwords.currentPassword || passwords.newPassword.length < 8) {
      setPasswordError('Enter your current password and a new password of at least 8 characters.');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordError('');
    setSavingPassword(true);
    try {
      await userService.changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast({ variant: 'success', title: 'Password updated successfully' });
    } catch (err) {
      setPasswordError(err?.message || 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCategory.name.trim()) return;
    try {
      await categoryService.create({
        name: newCategory.name.trim(),
        type: newCategory.type,
        color: newCategory.color,
      });
      setNewCategory({ name: '', type: 'expense', color: '#10B981' });
      addToast({ variant: 'success', title: 'Category created' });
      loadCategories();
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not create category', description: err?.message });
    }
  }

  async function handleDeleteCategory(id) {
    try {
      await categoryService.remove(id);
      setCategories((prev) => prev.filter((c) => (c._id || c.id) !== id));
      addToast({ variant: 'success', title: 'Category removed' });
    } catch (err) {
      addToast({ variant: 'error', title: 'Cannot remove category', description: err?.message });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        description="Manage your profile, currency & billing cycle preferences, categories, appearance, and account security."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader action={<User className="h-4 w-4" style={{ color: 'var(--mm-muted)' }} />}>
            <CardTitle>Profile &amp; Ledger Preferences</CardTitle>
            <CardDescription>Controls currency formatting and monthly period boundaries</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input
                label="Full Name"
                placeholder="Your display name"
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              />
              <Input
                label="Email Address"
                type="email"
                disabled
                value={profile.email}
                helperText="Account email cannot be modified directly."
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Currency"
                  value={profile.currency}
                  onChange={(e) => setProfile((p) => ({ ...p, currency: e.target.value }))}
                  options={[
                    { value: 'USD', label: 'USD ($)' },
                    { value: 'EUR', label: 'EUR (€)' },
                    { value: 'GBP', label: 'GBP (£)' },
                    { value: 'INR', label: 'INR (₹)' },
                  ]}
                />
                <Select
                  label="Timezone"
                  value={profile.timezone}
                  onChange={(e) => setProfile((p) => ({ ...p, timezone: e.target.value }))}
                  options={[
                    { value: 'UTC', label: 'UTC' },
                    { value: 'America/New_York', label: 'America/New_York' },
                    { value: 'Europe/London', label: 'Europe/London' },
                    { value: 'Asia/Kolkata', label: 'Asia/Kolkata' },
                  ]}
                />
                <Input
                  label="Cycle Start Day"
                  type="number"
                  min="1"
                  max="28"
                  value={profile.monthStartDay}
                  onChange={(e) => setProfile((p) => ({ ...p, monthStartDay: e.target.value }))}
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs cursor-pointer pt-1" style={{ color: 'var(--mm-text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={profile.saveAiHistory}
                  onChange={(e) => setProfile((p) => ({ ...p, saveAiHistory: e.target.checked }))}
                  className="h-4 w-4 rounded accent-[var(--mm-primary)]"
                />
                Save AI Finance Assistant conversation history
              </label>
              <Button type="submit" loading={savingProfile}>
                Save Preferences
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader action={<Sliders className="h-4 w-4" style={{ color: 'var(--mm-muted)' }} />}>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Theme preference is persisted automatically across sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'light', label: 'Light Mode', icon: Sun, desc: 'Crisp #F6F8FC canvas' },
                  { id: 'dark', label: 'Dark Mode', icon: Moon, desc: 'Deep #0B1120 slate' },
                ].map(({ id, label, icon: Icon, desc }) => {
                  const active = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTheme(id);
                        addToast({
                          variant: 'success',
                          title: `${label} enabled`,
                          description: 'Saved to your browser preferences.',
                        });
                      }}
                      className="flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--mm-primary-soft)' : 'var(--mm-bg)',
                        borderColor: active ? 'var(--mm-primary)' : 'var(--mm-border)',
                      }}
                    >
                      <Icon
                        className="mt-0.5 h-5 w-5 shrink-0"
                        style={{ color: active ? 'var(--mm-primary)' : 'var(--mm-muted)' }}
                      />
                      <div>
                        <p className="text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
                          {label}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--mm-muted)' }}>
                          {desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader action={<Shield className="h-4 w-4" style={{ color: 'var(--mm-muted)' }} />}>
              <CardTitle>Password &amp; Sessions</CardTitle>
              <CardDescription>Changing your password revokes other active sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-3.5" noValidate>
                <Input
                  label="Current Password"
                  type="password"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                />
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Input
                    label="New Password"
                    type="password"
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                  />
                  <Input
                    label="Confirm Password"
                    type="password"
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                  />
                </div>
                {passwordError ? (
                  <p role="alert" className="text-xs" style={{ color: 'var(--mm-danger)' }}>
                    {passwordError}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button type="submit" variant="outline" loading={savingPassword}>
                    Update Password
                  </Button>
                  {isAuthenticated ? (
                    <Button type="button" variant="ghost" leftIcon={LogOut} onClick={logoutAll}>
                      Revoke All Sessions
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Category Manager */}
      <Card>
        <CardHeader action={<Tag className="h-4 w-4" style={{ color: 'var(--mm-muted)' }} />}>
          <CardTitle>Categories</CardTitle>
          <CardDescription>Manage custom income and expense categories</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleAddCategory} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input
              label="Category Name"
              placeholder="e.g., Subscriptions"
              value={newCategory.name}
              onChange={(e) => setNewCategory((p) => ({ ...p, name: e.target.value }))}
            />
            <div className="sm:w-40">
              <Select
                label="Type"
                value={newCategory.type}
                onChange={(e) => setNewCategory((p) => ({ ...p, type: e.target.value }))}
                options={[
                  { value: 'expense', label: 'Expense' },
                  { value: 'income', label: 'Income' },
                ]}
              />
            </div>
            <Button type="submit" leftIcon={Plus} className="shrink-0">
              Add Category
            </Button>
          </form>

          {!categories.length ? (
            <EmptyState
              icon={Tag}
              title="No categories loaded"
              description="Default and custom categories appear here once connected to the backend."
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <div
                  key={cat._id || cat.id}
                  className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                  style={{ borderColor: 'var(--mm-border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || 'var(--mm-primary)' }}
                    />
                    <span className="truncate text-sm font-medium" style={{ color: 'var(--mm-text)' }}>
                      {cat.name}
                    </span>
                    <Badge variant={cat.type === 'income' ? 'success' : 'neutral'}>{cat.type}</Badge>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${cat.name}`}
                    onClick={() => handleDeleteCategory(cat._id || cat.id)}
                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--mm-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
