import { useState } from 'react'
import { SystemInformation } from '../components/dashboard/SystemInformation'
import SystemMetrics, { metrics } from '../components/dashboard/SystemMetrics'
import ResourceAnalytics from '../components/dashboard/ResourceAnalytics'
import NetworkStatus from '../components/dashboard/NetworkStatus'
import ProcessSummary from '../components/dashboard/ProcessSummary'
import RecentEvents from '../components/dashboard/RecentEvents'

export default function Overview({ snapshot, open, searchRef }) {
  const [selected, select] = useState('cpu')
  const metric = metrics.find((item) => item.key === selected)
  return (
    <>
      <SystemInformation device={snapshot.device} open={() => open('device')} />
      <SystemMetrics snapshot={snapshot} selected={selected} onSelect={select} />
      <div className="dashboard-grid">
        <ResourceAnalytics metric={metric} history={snapshot.history} />
        <NetworkStatus link={snapshot.link} />
        <ProcessSummary snapshot={snapshot} searchRef={searchRef} />
        <RecentEvents events={snapshot.events} />
      </div>
    </>
  )
}
