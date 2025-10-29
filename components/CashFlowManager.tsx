'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, Pencil, Trash2, DollarSign } from 'lucide-react';

interface CashFlow {
  id: string;
  flowId: string;
  transactionDate: string;
  amount: number;
  transactionType: 'Deposit' | 'Withdrawal';
  notes: string;
  createdAt: string;
}

interface CashFlowManagerProps {
  portfolioId: string;
  onUpdate?: () => void;
}

export default function CashFlowManager({ portfolioId, onUpdate }: CashFlowManagerProps) {
  const [open, setOpen] = useState(false);
  const [cashFlows, setCashFlows] = useState<CashFlow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    transactionDate: new Date().toISOString().split('T')[0],
    amount: '',
    transactionType: 'Deposit' as 'Deposit' | 'Withdrawal',
    notes: '',
  });

  useEffect(() => {
    if (open) {
      fetchCashFlows();
    }
  }, [open]);

  const fetchCashFlows = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/cash-flows/get?portfolioId=${portfolioId}`);

      if (!response.ok) {
        throw new Error('Failed to fetch cash flows');
      }

      const data = await response.json();
      setCashFlows(data.cashFlows || []);
    } catch (err: any) {
      console.error('Error fetching cash flows:', err);
      setError(err.message || 'Failed to fetch cash flows');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.amount || Number(formData.amount) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const url = editingId ? '/api/cash-flows/update' : '/api/cash-flows/create';
      const method = editingId ? 'PATCH' : 'POST';

      const payload = editingId
        ? {
            recordId: editingId,
            ...formData,
            amount: Number(formData.amount),
          }
        : {
            portfolioId,
            ...formData,
            amount: Number(formData.amount),
          };

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save cash flow');
      }

      // Reset form
      setFormData({
        transactionDate: new Date().toISOString().split('T')[0],
        amount: '',
        transactionType: 'Deposit',
        notes: '',
      });
      setEditingId(null);

      // Refresh list
      await fetchCashFlows();

      // Notify parent to update IRR
      onUpdate?.();
    } catch (err: any) {
      console.error('Error saving cash flow:', err);
      setError(err.message || 'Failed to save cash flow');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (cashFlow: CashFlow) => {
    setFormData({
      transactionDate: cashFlow.transactionDate,
      amount: cashFlow.amount.toString(),
      transactionType: cashFlow.transactionType,
      notes: cashFlow.notes,
    });
    setEditingId(cashFlow.id);
  };

  const handleDelete = async (recordId: string) => {
    if (!confirm('Are you sure you want to delete this cash flow?')) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/cash-flows/delete?recordId=${recordId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete cash flow');
      }

      // Refresh list
      await fetchCashFlows();

      // Notify parent to update IRR
      onUpdate?.();
    } catch (err: any) {
      console.error('Error deleting cash flow:', err);
      setError(err.message || 'Failed to delete cash flow');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(Math.abs(value));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center gap-2">
          <DollarSign className="w-4 h-4" />
          Manage Cash Flows
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cash Flow Management</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Add/Edit Form */}
          <form onSubmit={handleSubmit} className="space-y-4 border-b pb-6">
            <h3 className="font-semibold text-sm text-gray-700 dark:text-gray-300">
              {editingId ? 'Edit Cash Flow' : 'Add Cash Flow'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Transaction Date
                </label>
                <Input
                  type="date"
                  value={formData.transactionDate}
                  onChange={(e) => setFormData({ ...formData, transactionDate: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Transaction Type
                </label>
                <Select
                  value={formData.transactionType}
                  onValueChange={(value: 'Deposit' | 'Withdrawal') =>
                    setFormData({ ...formData, transactionType: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Deposit">Deposit</SelectItem>
                    <SelectItem value="Withdrawal">Withdrawal</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Amount ($)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Notes (optional)
                </label>
                <Input
                  type="text"
                  placeholder="Add notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <Button type="submit" disabled={loading} className="bg-purple-600 hover:bg-purple-700">
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    {editingId ? 'Update' : 'Add'} Cash Flow
                  </>
                )}
              </Button>

              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingId(null);
                    setFormData({
                      transactionDate: new Date().toISOString().split('T')[0],
                      amount: '',
                      transactionType: 'Deposit',
                      notes: '',
                    });
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>

          {/* Cash Flows List */}
          <div>
            <h3 className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">
              Cash Flow History
            </h3>

            {loading && cashFlows.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                Loading cash flows...
              </div>
            ) : cashFlows.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                No cash flows yet. Add your first deposit or withdrawal above.
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Date
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Type
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Amount
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Notes
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {cashFlows.map((flow) => (
                      <tr key={flow.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                        <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100">
                          {formatDate(flow.transactionDate)}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className={`px-2 py-1 rounded text-xs font-semibold ${
                              flow.transactionType === 'Deposit'
                                ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                                : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
                            }`}
                          >
                            {flow.transactionType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-medium text-gray-900 dark:text-gray-100">
                          {formatCurrency(flow.amount)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {flow.notes || '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleEdit(flow)}
                              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
                              title="Edit"
                            >
                              <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            </button>
                            <button
                              onClick={() => handleDelete(flow.id)}
                              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
