import React from 'react';
import { ShieldCheck, Check, X, FileText, Globe, Printer, Layers } from 'lucide-react';

export const LicensingPage: React.FC = () => {
  return (
    <div className="w-full min-h-screen bg-background animate-fade-in pb-20">
      
      {/* Hero Section */}
      <div className="relative py-20 px-4 sm:px-8 bg-surface border-b border-white/5">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-6 border border-primary/20">
             <ShieldCheck size={32} />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-6">Licensing Agreements</h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Simple, transparent usage rights for creative professionals. We believe in making high-quality assets accessible and safe to use.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
        
        {/* License Types Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-20">
            
            {/* Standard License */}
            <div className="bg-surface border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-colors">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400">
                        <Globe size={24} />
                    </div>
                    <div>
                        <h3 className="text-2xl font-bold text-white">Standard License</h3>
                        <p className="text-sm text-gray-400">For most digital use cases</p>
                    </div>
                </div>
                <div className="space-y-4 mb-8">
                    <p className="text-gray-300 leading-relaxed">
                        The Standard License is designed for digital creators, web designers, and social media managers. It covers usage in non-commercial and limited commercial settings where the asset is not the primary value of the end product.
                    </p>
                    <ul className="space-y-3">
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-blue-400 mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Websites, blogs, and social media posts</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-blue-400 mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Digital marketing and email newsletters</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-blue-400 mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Internal presentations and reports</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-blue-400 mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Personal prints (not for resale)</span>
                        </li>
                    </ul>
                </div>
            </div>

            {/* Editorial / Extended License */}
            <div className="bg-surface border border-primary/20 rounded-2xl p-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Layers size={100} className="text-primary" />
                </div>
                <div className="flex items-center gap-3 mb-6 relative z-10">
                    <div className="p-3 bg-primary/10 rounded-xl text-primary">
                        <Printer size={24} />
                    </div>
                    <div>
                        <h3 className="text-2xl font-bold text-white">Editorial & Extended</h3>
                        <p className="text-sm text-gray-400">For publishing and high-impact use</p>
                    </div>
                </div>
                <div className="space-y-4 mb-8 relative z-10">
                    <p className="text-gray-300 leading-relaxed">
                        Required for news reporting, publishing, and commercial merchandise. Editorial assets are strictly for newsworthy or public interest purposes and cannot be used for commercial advertising without additional clearances.
                    </p>
                    <ul className="space-y-3">
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-primary mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Newspapers, magazines, and textbooks</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-primary mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">TV, Film, and Documentary usage</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-primary mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Products for resale (Merchandise) *</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <Check size={18} className="text-primary mt-1 flex-shrink-0" />
                            <span className="text-sm text-gray-300">Unlimited print run circulation</span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>

        {/* Detailed Usage Table */}
        <div className="mb-20">
            <h2 className="text-3xl font-bold text-white mb-8">Usage Rights Comparison</h2>
            <div className="bg-surface border border-white/10 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-white/5 border-b border-white/10">
                                <th className="p-6 text-sm font-bold text-gray-400 uppercase tracking-wider w-1/3">Usage Scenario</th>
                                <th className="p-6 text-sm font-bold text-blue-400 uppercase tracking-wider w-1/3">Standard</th>
                                <th className="p-6 text-sm font-bold text-primary uppercase tracking-wider w-1/3">Editorial / Extended</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            <tr className="hover:bg-white/5 transition-colors">
                                <td className="p-6 text-white font-medium">Digital Web Use</td>
                                <td className="p-6 text-gray-300"><Check size={18} className="inline mr-2 text-green-500" /> Unlimited</td>
                                <td className="p-6 text-gray-300"><Check size={18} className="inline mr-2 text-green-500" /> Unlimited</td>
                            </tr>
                            <tr className="hover:bg-white/5 transition-colors">
                                <td className="p-6 text-white font-medium">Print Copies</td>
                                <td className="p-6 text-gray-300">Up to 500,000</td>
                                <td className="p-6 text-gray-300"><Check size={18} className="inline mr-2 text-green-500" /> Unlimited</td>
                            </tr>
                            <tr className="hover:bg-white/5 transition-colors">
                                <td className="p-6 text-white font-medium">Merchandise for Resale</td>
                                <td className="p-6 text-gray-500"><X size={18} className="inline mr-2 text-red-500" /> Not Permitted</td>
                                <td className="p-6 text-gray-300"><Check size={18} className="inline mr-2 text-green-500" /> Permitted</td>
                            </tr>
                            <tr className="hover:bg-white/5 transition-colors">
                                <td className="p-6 text-white font-medium">Out of Home Advertising (Billboards)</td>
                                <td className="p-6 text-gray-500"><X size={18} className="inline mr-2 text-red-500" /> Not Permitted</td>
                                <td className="p-6 text-gray-300"><Check size={18} className="inline mr-2 text-green-500" /> Permitted</td>
                            </tr>
                            <tr className="hover:bg-white/5 transition-colors">
                                <td className="p-6 text-white font-medium">Alteration of Editorial Content</td>
                                <td className="p-6 text-gray-500">N/A</td>
                                <td className="p-6 text-gray-500"><X size={18} className="inline mr-2 text-red-500" /> Strictly Prohibited **</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <p className="text-xs text-gray-500 mt-4">
                ** Editorial images must remain truthful to the original context. Minor retouching is allowed (cropping, color correction), but altering the meaning or subject matter is prohibited.
            </p>
        </div>

        {/* Restrictions Section */}
        <div className="bg-red-500/5 border border-red-500/10 rounded-2xl p-8 mb-16">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
                <X className="text-red-500" /> Universal Restrictions
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex gap-4">
                    <span className="text-red-500 font-bold">01.</span>
                    <p className="text-gray-300 text-sm">
                        <strong className="text-white block mb-1">Unlawful Use</strong>
                        You may not use content in a pornographic, defamatory, or otherwise unlawful manner.
                    </p>
                </div>
                <div className="flex gap-4">
                    <span className="text-red-500 font-bold">02.</span>
                    <p className="text-gray-300 text-sm">
                        <strong className="text-white block mb-1">Trademark & Logo Use</strong>
                        You may not use content as part of a trademark, design mark, tradename, business name, service mark, or logo.
                    </p>
                </div>
                <div className="flex gap-4">
                    <span className="text-red-500 font-bold">03.</span>
                    <p className="text-gray-300 text-sm">
                        <strong className="text-white block mb-1">Sensitive Subjects</strong>
                        Editorial content cannot be used for commercial or promotional purposes without a specific commercial release from the rights holder.
                    </p>
                </div>
                <div className="flex gap-4">
                    <span className="text-red-500 font-bold">04.</span>
                    <p className="text-gray-300 text-sm">
                        <strong className="text-white block mb-1">Resale of Raw Files</strong>
                        You cannot redistribute, resell, lease, license, or offer the file itself to others.
                    </p>
                </div>
            </div>
        </div>

        {/* Contact CTA */}
        <div className="text-center bg-white/5 rounded-2xl p-12 border border-white/5">
            <FileText size={48} className="mx-auto text-gray-400 mb-6" />
            <h2 className="text-2xl font-bold text-white mb-4">Need Enterprise Licensing?</h2>
            <p className="text-gray-400 max-w-xl mx-auto mb-8">
                For multi-seat licenses, unlimited indemnification, or custom API access, please contact our enterprise sales team.
            </p>
            <button className="bg-white hover:bg-gray-200 text-black font-bold py-3 px-8 rounded-xl transition-colors">
                Contact Sales
            </button>
        </div>

      </div>
    </div>
  );
};