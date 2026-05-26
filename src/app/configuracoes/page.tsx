'use client';
import { useState, useRef } from 'react';
import { Save, Building2, Calculator, RefreshCw, Upload, X, ImageIcon } from 'lucide-react';
import { useStore } from '@/lib/store';
import Header from '@/components/layout/Header';
import { DEFAULT_PRICING, PricingConfig } from '@/lib/pricing';
import { formatCurrency } from '@/lib/utils';
import { calculatePrice } from '@/lib/pricing';

export default function ConfiguracoesPage() {
  const { state, dispatch } = useStore();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [company, setCompany] = useState({ name: state.companyName, phone: state.companyPhone });
  const [logoPreview, setLogoPreview] = useState<string>(state.companyLogo);
  const [pricing, setPricing] = useState<PricingConfig>(state.pricing);
  const [saved, setSaved] = useState(false);

  function handleLogoUpload(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => setLogoPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    setLogoPreview('');
  }

  function saveCompany() {
    dispatch({ type: 'UPDATE_COMPANY', payload: { ...company, logo: logoPreview } });
    flash();
  }

  function savePricing() {
    dispatch({ type: 'UPDATE_PRICING', payload: pricing });
    flash();
  }

  function resetPricing() {
    if (!confirm('Restaurar tabela de preços padrão?')) return;
    setPricing(DEFAULT_PRICING);
    dispatch({ type: 'UPDATE_PRICING', payload: DEFAULT_PRICING });
    flash();
  }

  function flash() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function updateRange(index: number, field: 'maxArea' | 'price', value: number) {
    const ranges = pricing.baseRanges.map((r, i) => i === index ? { ...r, [field]: value } : r);
    setPricing((p) => ({ ...p, baseRanges: ranges }));
  }

  const previewSizes = [40, 70, 100, 130, 160, 200, 250, 350];

  return (
    <div className="flex flex-col flex-1">
      <Header title="Configurações" />
      <main className="flex-1 p-6 max-w-3xl space-y-6">
        {saved && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-lg flex items-center gap-2">
            <Save className="w-4 h-4" /> Configurações salvas com sucesso!
          </div>
        )}

        {/* Company */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-800">Dados da Empresa</h3>
          </div>

          {/* Logo */}
          <div className="mb-5">
            <label className="block text-xs font-medium text-gray-600 mb-2">Logo da empresa</label>
            <div className="flex items-center gap-4">
              {/* Preview */}
              <div className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center bg-gray-50 overflow-hidden flex-shrink-0">
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-gray-300" />
                )}
              </div>
              <div className="space-y-2">
                <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0] ?? null)} />
                <button type="button" onClick={() => logoInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
                  <Upload className="w-4 h-4" /> Enviar logo
                </button>
                {logoPreview && (
                  <button type="button" onClick={removeLogo}
                    className="flex items-center gap-2 px-4 py-2 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50">
                    <X className="w-4 h-4" /> Remover logo
                  </button>
                )}
                <p className="text-xs text-gray-400">PNG, JPG ou SVG. Recomendado: fundo transparente.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Nome da empresa</label>
              <input value={company.name} onChange={(e) => setCompany((p) => ({ ...p, name: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">WhatsApp da empresa</label>
              <input value={company.phone} onChange={(e) => setCompany((p) => ({ ...p, phone: e.target.value }))}
                placeholder="(41) 99999-9999"
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <button onClick={saveCompany}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Salvar dados da empresa
          </button>
        </div>

        {/* Pricing */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-blue-600" />
              <h3 className="font-semibold text-gray-800">Tabela de Preços</h3>
            </div>
            <button onClick={resetPricing} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700">
              <RefreshCw className="w-3.5 h-3.5" /> Restaurar padrão
            </button>
          </div>

          <div className="mb-5">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Faixas por área (sem mobília)</p>
            <div className="space-y-2">
              {pricing.baseRanges.map((range, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm text-gray-500 w-10">até</span>
                  <div className="flex items-center gap-1">
                    <input type="number" value={range.maxArea}
                      onChange={(e) => updateRange(i, 'maxArea', Number(e.target.value))}
                      className="w-20 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <span className="text-sm text-gray-500">m²</span>
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-gray-500">R$</span>
                    <input type="number" value={range.price}
                      onChange={(e) => updateRange(i, 'price', Number(e.target.value))}
                      className="w-24 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Multiplicador mobiliado</label>
              <div className="flex items-center gap-2">
                <input type="number" step="0.05" value={pricing.furnishedMultiplier}
                  onChange={(e) => setPricing((p) => ({ ...p, furnishedMultiplier: Number(e.target.value) }))}
                  className="w-24 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-sm text-gray-500">× (ex: 1.4 = +40%)</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Multiplicador comercial</label>
              <div className="flex items-center gap-2">
                <input type="number" step="0.05" value={pricing.commercialMultiplier}
                  onChange={(e) => setPricing((p) => ({ ...p, commercialMultiplier: Number(e.target.value) }))}
                  className="w-24 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-sm text-gray-500">× (ex: 1.25 = +25%)</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Valor por m² extra (sem mobília)</label>
              <div className="flex items-center gap-1">
                <span className="text-sm text-gray-500">R$</span>
                <input type="number" step="0.5" value={pricing.pricePerExtraM2}
                  onChange={(e) => setPricing((p) => ({ ...p, pricePerExtraM2: Number(e.target.value) }))}
                  className="w-24 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Valor por m² extra (mobiliado)</label>
              <div className="flex items-center gap-1">
                <span className="text-sm text-gray-500">R$</span>
                <input type="number" step="0.5" value={pricing.pricePerExtraM2Furnished}
                  onChange={(e) => setPricing((p) => ({ ...p, pricePerExtraM2Furnished: Number(e.target.value) }))}
                  className="w-24 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>

          {/* Preview table */}
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Simulação com tabela atual</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-500">
                    <th className="text-left py-1.5">Área</th>
                    <th className="text-right py-1.5">Residencial s/ mob.</th>
                    <th className="text-right py-1.5">Residencial c/ mob.</th>
                    <th className="text-right py-1.5">Comercial s/ mob.</th>
                    <th className="text-right py-1.5">Comercial c/ mob.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {previewSizes.map((area) => (
                    <tr key={area}>
                      <td className="py-1.5 font-medium text-gray-700">{area} m²</td>
                      <td className="py-1.5 text-right text-gray-600">{formatCurrency(calculatePrice(area, false, 'residencial', pricing))}</td>
                      <td className="py-1.5 text-right text-gray-600">{formatCurrency(calculatePrice(area, true, 'residencial', pricing))}</td>
                      <td className="py-1.5 text-right text-gray-600">{formatCurrency(calculatePrice(area, false, 'comercial', pricing))}</td>
                      <td className="py-1.5 text-right text-gray-600">{formatCurrency(calculatePrice(area, true, 'comercial', pricing))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <button onClick={savePricing}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Salvar preços
          </button>
        </div>
      </main>
    </div>
  );
}
