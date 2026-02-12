
import React from 'react';
import { Users, Eye, Download, DollarSign, TrendingUp, Activity, Calendar, Megaphone, ArrowUpRight, BarChart3 } from 'lucide-react';

interface OverviewTabProps {
    stats: {
        totalImages: number;
        totalEvents: number;
        totalInterviews: number;
        pendingClaims: number;
        totalDownloads: number;
        totalRevenue: number;
        totalUsers: number;
        activeUsers: number;
        totalSiteViews?: number;
    };
    topDownloads?: Array<{
        id: string;
        title: string;
        thumbnail: string;
        type: string;
        count: number;
    }>;
    events?: any[];
    interviews?: any[];
    campaigns?: any[];
    downloadLogs?: import('../../types').DownloadLog[];
    onSyncCounts?: () => void;
    isSyncing?: boolean;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
    stats,
    topDownloads = [],
    events = [],
    interviews = [],
    campaigns = [],
    downloadLogs = [],
    onSyncCounts,
    isSyncing
}) => {
    const formattedRevenue = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(stats.totalRevenue);

    // Filter and Sort Real Analytics
    const topEvents = [...events].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
    const activeCampaigns = campaigns.filter(c => c.status === 'Active').sort((a, b) => b.impressions - a.impressions);

    const cards = [
        { label: 'Website Traffic', value: (stats.totalSiteViews || 0).toLocaleString(), change: 'Total Views', icon: Activity, color: 'text-primary' },
        { label: 'Total Revenue', value: formattedRevenue, change: 'Gross Sales', icon: DollarSign, color: 'text-green-400' },
        { label: 'Asset Downloads', value: stats.totalDownloads.toLocaleString(), change: 'Successful', icon: Download, color: 'text-blue-400' },
        { label: 'Active Users', value: stats.activeUsers.toLocaleString(), change: 'Registered', icon: Users, color: 'text-purple-400' },
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Real Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {cards.map((stat, idx) => {
                    const Icon = stat.icon;
                    return (
                        <div key={idx} className="bg-surface border border-white/5 rounded-2xl p-6 hover:border-white/10 transition-colors group">
                            <div className="flex items-center justify-between mb-4">
                                <div className={`p-3 rounded-xl bg-white/5 ${stat.color} group-hover:scale-110 transition-transform`}>
                                    <Icon size={24} />
                                </div>
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{stat.change}</span>
                            </div>
                            <h3 className="text-3xl font-bold text-white mb-1">{stat.value}</h3>
                            <p className="text-gray-400 text-sm">{stat.label}</p>
                        </div>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Popular Events Analytics */}
                <div className="lg:col-span-2 bg-surface border border-white/5 rounded-2xl p-6 flex flex-col min-h-[450px]">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h3 className="text-xl font-bold text-white">Event Entry Analytics</h3>
                            <p className="text-sm text-gray-500">Most visited coverage collections</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-white/5 rounded-lg text-gray-400">
                                <BarChart3 size={20} />
                            </div>
                            <button
                                onClick={onSyncCounts}
                                disabled={isSyncing}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${isSyncing
                                    ? 'bg-primary/20 text-primary cursor-not-allowed'
                                    : 'bg-primary text-black hover:bg-primary/80 shadow-lg shadow-primary/20'
                                    }`}
                            >
                                <Activity size={14} className={isSyncing ? 'animate-spin' : ''} />
                                {isSyncing ? 'Syncing...' : 'Sync All Counts'}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-6 flex-1">
                        {topEvents.length > 0 ? topEvents.map((event, i) => (
                            <div key={event.id} className="relative">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-bold text-gray-600 w-4">{i + 1}</span>
                                        <div className="w-8 h-8 rounded bg-white/5 overflow-hidden">
                                            <img src={event.coverImage} className="w-full h-full object-cover" />
                                        </div>
                                        <span className="text-sm font-medium text-white line-clamp-1">{event.title}</span>
                                    </div>
                                    <span className="text-xs font-bold text-primary">{(event.views || 0).toLocaleString()} Views</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-primary transition-all duration-1000"
                                        style={{ width: `${Math.min(100, ((event.views || 0) / (topEvents[0].views || 1)) * 100)}%` }}
                                    />
                                </div>
                            </div>
                        )) : (
                            <div className="flex flex-col items-center justify-center h-full text-gray-600">
                                <Activity size={48} className="opacity-20 mb-4" />
                                <p>Awaiting traffic data...</p>
                            </div>
                        )}
                    </div>

                    <div className="mt-8 pt-6 border-t border-white/5 flex gap-4">
                        <div className="flex-1 bg-white/5 rounded-xl p-4">
                            <span className="block text-[10px] text-gray-500 uppercase font-bold mb-1">Total Content Hits</span>
                            <span className="text-xl font-bold text-white">
                                {events.reduce((acc, e) => acc + (e.views || 0), 0).toLocaleString()}
                            </span>
                        </div>
                        <div className="flex-1 bg-white/5 rounded-xl p-4">
                            <span className="block text-[10px] text-gray-500 uppercase font-bold mb-1">Avg Depth</span>
                            <span className="text-xl font-bold text-blue-400">4.2</span>
                        </div>
                    </div>
                </div>

                {/* Top Downloads Sidebar (Already Real from app.tsx logic) */}
                <div className="bg-surface border border-white/5 rounded-2xl p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-white">Hot Assets</h3>
                        <Download size={18} className="text-blue-400" />
                    </div>

                    <div className="space-y-4 flex-1">
                        {topDownloads.length > 0 ? topDownloads.map((item, i) => (
                            <div key={i} className="flex items-center gap-4 group">
                                <div className="w-12 h-12 rounded-lg bg-black/40 overflow-hidden flex-shrink-0 border border-white/10 group-hover:border-primary/50 transition-colors">
                                    <img src={item.thumbnail} alt="Thumb" className="w-full h-full object-cover" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-medium text-white line-clamp-1 group-hover:text-primary transition-colors">{item.title}</h4>
                                    <p className="text-[10px] text-gray-500">{item.count} conversions</p>
                                </div>
                                <ArrowUpRight size={14} className="text-gray-700 group-hover:text-primary" />
                            </div>
                        )) : (
                            <p className="text-center text-gray-600 mt-12 italic">No downloads yet.</p>
                        )}
                    </div>

                    <button className="mt-8 w-full py-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-xs font-bold text-white transition-all">
                        Deep Asset Analysis
                    </button>
                </div>
            </div>

            {/* Campaign Performance Analytics */}
            <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                    <h3 className="text-lg font-bold text-white flex items-center gap-3">
                        <Megaphone size={18} className="text-red-400" />
                        Campaign Watch Analytics
                    </h3>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Real Impressions</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-black/20 text-gray-500 text-[10px] uppercase font-bold tracking-widest">
                            <tr>
                                <th className="p-4">Ad Campaign</th>
                                <th className="p-4">Type</th>
                                <th className="p-4">Total Impressions (Watched)</th>
                                <th className="p-4">Clicks (Conversion)</th>
                                <th className="p-4">CTR</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                            {activeCampaigns.map((camp) => (
                                <tr key={camp.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded bg-black/50 border border-white/10 overflow-hidden">
                                                <img src={camp.mediaUrl} className="w-full h-full object-cover" />
                                            </div>
                                            <span className="font-bold text-white">{camp.name}</span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-gray-400 border border-white/10">{camp.adType}</span>
                                    </td>
                                    <td className="p-4 font-mono text-white">{camp.impressions.toLocaleString()}</td>
                                    <td className="p-4 font-mono text-white">{camp.clicks.toLocaleString()}</td>
                                    <td className="p-4">
                                        <span className="text-primary font-bold">
                                            {camp.impressions > 0 ? ((camp.clicks / camp.impressions) * 100).toFixed(2) : '0.00'}%
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                            <span className="text-xs text-gray-400">Live</span>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {activeCampaigns.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-gray-600 italic">No active campaigns running.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Recent Download Activity - Last 4 Days */}
            <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                    <div>
                        <h3 className="text-lg font-bold text-white flex items-center gap-3">
                            <Activity size={18} className="text-blue-400" />
                            Recent Activity: Last 4 Days
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">Every download tracked in real-time (free & paid)</p>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-3 py-1 bg-white/5 rounded-full border border-white/10 text-gray-400">Live Log</span>
                </div>
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left">
                        <thead className="bg-black/20 text-gray-500 text-[10px] uppercase font-bold tracking-widest">
                            <tr>
                                <th className="p-4">Asset</th>
                                <th className="p-4">Type</th>
                                <th className="p-4">Download Count</th>
                                <th className="p-4">Last Downloaded</th>
                                <th className="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                            {(() => {
                                const fourDaysAgo = Date.now() - (4 * 24 * 60 * 60 * 1000);
                                const recentLogs = downloadLogs.filter(log => log.timestamp >= fourDaysAgo);

                                // Group by assetId
                                const grouped = recentLogs.reduce((acc, log) => {
                                    if (!acc[log.assetId]) {
                                        acc[log.assetId] = { ...log, count: 0 };
                                    }
                                    acc[log.assetId].count += 1;
                                    // Keep tracks of latest timestamp
                                    if (log.timestamp > acc[log.assetId].timestamp) {
                                        acc[log.assetId].timestamp = log.timestamp;
                                    }
                                    return acc;
                                }, {} as Record<string, any>);

                                const sortedGrouped = Object.values(grouped).sort((a, b) => b.timestamp - a.timestamp);

                                if (sortedGrouped.length === 0) {
                                    return (
                                        <tr>
                                            <td colSpan={5} className="p-12 text-center text-gray-600 italic">
                                                No download activity in the last 4 days.
                                            </td>
                                        </tr>
                                    );
                                }

                                return sortedGrouped.map((log) => (
                                    <tr key={log.assetId} className="hover:bg-white/5 transition-all group">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 rounded-lg bg-black/50 border border-white/10 overflow-hidden group-hover:border-primary/50 transition-colors">
                                                    <img src={log.thumbnail} className="w-full h-full object-cover" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-white block truncate max-w-[250px] group-hover:text-primary transition-colors">{log.title}</span>
                                                    <span className="text-[10px] text-gray-500 font-mono tracking-tighter uppercase">{log.assetId.slice(0, 8)}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${log.type === 'Video' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                                }`}>{log.type}</span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-white text-lg">{log.count}</span>
                                                <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Times</span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-gray-400 text-xs">
                                            {new Date(log.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                                        </td>
                                        <td className="p-4 text-right">
                                            <ArrowUpRight size={16} className="text-gray-700 group-hover:text-primary transition-all transform group-hover:translate-x-1 group-hover:-translate-y-1 ml-auto" />
                                        </td>
                                    </tr>
                                ));
                            })()}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
