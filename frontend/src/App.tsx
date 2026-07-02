import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import './App.css'

type Row = Record<string, string>
type ColumnKind = 'number' | 'date' | 'category'
type ChartType = 'bar' | 'line' | 'area' | 'scatter' | 'pie' | 'histogram' | 'heatmap'

type ColumnProfile = {
  name: string
  kind: ColumnKind
  filled: number
  unique: number
  min?: number
  max?: number
  average?: number
}

type SavedDashboard = {
  id: string
  name: string
  chartType: ChartType
  xAxis: string
  yAxis: string
  groupBy: string
  filterColumn: string
  filterValue: string
  createdAt: string
}

const sampleCsv = `Month,Department,Revenue,Expenses,Attendance,Accuracy
Jan,Sales,52000,33000,88,94
Feb,Sales,61000,35200,91,95
Mar,Sales,76000,40100,93,96
Apr,Sales,69000,38900,90,94
May,Sales,85000,43000,95,97
Jan,Engineering,74000,51000,84,91
Feb,Engineering,79000,52500,86,92
Mar,Engineering,83000,54800,89,93
Apr,Engineering,91000,57100,92,94
May,Engineering,97000,59800,94,95
Jan,Support,36000,24000,81,89
Feb,Support,42000,25200,83,90
Mar,Support,45000,26500,85,91
Apr,Support,47000,27900,86,91
May,Support,53000,29100,88,92`

const chartTypes: Array<{ value: ChartType; label: string }> = [
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'scatter', label: 'Scatter' },
  { value: 'pie', label: 'Pie' },
  { value: 'histogram', label: 'Histogram' },
  { value: 'heatmap', label: 'Heatmap' },
]

const palette = ['#2563eb', '#0f766e', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d']

function parseCsv(text: string): Row[] {
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]

    if (char === '"' && quoted && next === '"') {
      field += '"'
      index += 1
    } else if (char === '"') {
      quoted = !quoted
    } else if ((char === ',' || char === '\t') && !quoted) {
      row.push(field.trim())
      field = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') index += 1
      row.push(field.trim())
      if (row.some(Boolean)) rows.push(row)
      field = ''
      row = []
    } else {
      field += char
    }
  }

  row.push(field.trim())
  if (row.some(Boolean)) rows.push(row)

  const headers = rows[0]?.map((header, index) => header || `Column ${index + 1}`) ?? []
  return rows.slice(1).map((cells) =>
    headers.reduce<Row>((record, header, index) => {
      record[header] = cells[index] ?? ''
      return record
    }, {}),
  )
}

function toNumber(value: string): number | null {
  const normalized = value.replace(/[$,%\s]/g, '')
  if (!normalized) return null
  const number = Number(normalized)
  return Number.isFinite(number) ? number : null
}

function profileColumns(rows: Row[]): ColumnProfile[] {
  const columns = Object.keys(rows[0] ?? {})
  return columns.map((name) => {
    const values = rows.map((row) => row[name]).filter(Boolean)
    const numbers = values.map(toNumber).filter((value): value is number => value !== null)
    const dates = values.filter((value) => !Number.isNaN(Date.parse(value)))
    const isNumeric = values.length > 0 && numbers.length / values.length > 0.75
    const isDate = !isNumeric && values.length > 0 && dates.length / values.length > 0.75
    const total = numbers.reduce((sum, value) => sum + value, 0)

    return {
      name,
      kind: isNumeric ? 'number' : isDate ? 'date' : 'category',
      filled: values.length,
      unique: new Set(values).size,
      min: isNumeric ? Math.min(...numbers) : undefined,
      max: isNumeric ? Math.max(...numbers) : undefined,
      average: isNumeric ? total / numbers.length : undefined,
    }
  })
}

function compact(value: number): string {
  return Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

function saveTextFile(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function App() {
  const [rows, setRows] = useState<Row[]>(() => parseCsv(sampleCsv))
  const [fileName, setFileName] = useState('sample-business-attendance.csv')
  const [chartType, setChartType] = useState<ChartType>('bar')
  const [xAxis, setXAxis] = useState('Month')
  const [yAxis, setYAxis] = useState('Revenue')
  const [groupBy, setGroupBy] = useState('Department')
  const [filterColumn, setFilterColumn] = useState('Department')
  const [filterValue, setFilterValue] = useState('All')
  const [dashboardName, setDashboardName] = useState('Monthly Performance Overview')
  const [savedDashboards, setSavedDashboards] = useState<SavedDashboard[]>(() => {
    const cached = localStorage.getItem('visualai-dashboards')
    return cached ? JSON.parse(cached) : []
  })
  const chartRef = useRef<HTMLDivElement>(null)

  const columns = useMemo(() => profileColumns(rows), [rows])
  const numericColumns = columns.filter((column) => column.kind === 'number')
  const categoryColumns = columns.filter((column) => column.kind !== 'number')
  const activeFilterValues = useMemo(() => {
    if (!filterColumn) return []
    return Array.from(new Set(rows.map((row) => row[filterColumn]).filter(Boolean))).slice(0, 30)
  }, [filterColumn, rows])
  const filteredRows = useMemo(() => {
    if (!filterColumn || filterValue === 'All') return rows
    return rows.filter((row) => row[filterColumn] === filterValue)
  }, [filterColumn, filterValue, rows])
  const totals = useMemo(() => {
    return numericColumns.slice(0, 4).map((column) => {
      const values = filteredRows.map((row) => toNumber(row[column.name]) ?? 0)
      return {
        label: column.name,
        value: values.reduce((sum, value) => sum + value, 0),
        average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
      }
    })
  }, [filteredRows, numericColumns])

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const parsedRows = parseCsv(String(reader.result ?? ''))
      if (!parsedRows.length) return
      const nextColumns = profileColumns(parsedRows)
      const nextNumber = nextColumns.find((column) => column.kind === 'number')?.name ?? nextColumns[0]?.name ?? ''
      const nextCategory = nextColumns.find((column) => column.kind !== 'number')?.name ?? nextColumns[0]?.name ?? ''

      setRows(parsedRows)
      setFileName(file.name)
      setXAxis(nextCategory)
      setYAxis(nextNumber)
      setGroupBy(nextCategory)
      setFilterColumn(nextCategory)
      setFilterValue('All')
    }
    reader.readAsText(file)
  }

  function saveDashboard() {
    const nextDashboard: SavedDashboard = {
      id: crypto.randomUUID(),
      name: dashboardName || 'Untitled Dashboard',
      chartType,
      xAxis,
      yAxis,
      groupBy,
      filterColumn,
      filterValue,
      createdAt: new Date().toISOString(),
    }
    const nextDashboards = [nextDashboard, ...savedDashboards].slice(0, 8)
    setSavedDashboards(nextDashboards)
    localStorage.setItem('visualai-dashboards', JSON.stringify(nextDashboards))
  }

  function loadDashboard(dashboard: SavedDashboard) {
    setDashboardName(dashboard.name)
    setChartType(dashboard.chartType)
    setXAxis(dashboard.xAxis)
    setYAxis(dashboard.yAxis)
    setGroupBy(dashboard.groupBy)
    setFilterColumn(dashboard.filterColumn)
    setFilterValue(dashboard.filterValue)
  }

  function exportSvg() {
    const svg = chartRef.current?.querySelector('svg')
    if (!svg) return
    saveTextFile(`${dashboardName || 'dashboard'}.svg`, svg.outerHTML, 'image/svg+xml')
  }

  function exportCsv() {
    const headers = Object.keys(filteredRows[0] ?? {})
    const body = filteredRows.map((row) =>
      headers.map((header) => `"${String(row[header] ?? '').replace(/"/g, '""')}"`).join(','),
    )
    saveTextFile(`${dashboardName || 'filtered-data'}.csv`, [headers.join(','), ...body].join('\n'), 'text/csv')
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">VA</span>
          <div>
            <strong>VisualAI</strong>
            <small>Data visualization studio</small>
          </div>
        </div>

        <nav className="nav-list" aria-label="Workspace sections">
          <a href="#upload">Upload</a>
          <a href="#profile">Profile</a>
          <a href="#builder">Builder</a>
          <a href="#dashboards">Dashboards</a>
        </nav>

        <section className="panel saved-panel" id="dashboards">
          <div className="section-title">
            <span>Saved</span>
            <small>{savedDashboards.length} local</small>
          </div>
          {savedDashboards.length === 0 ? (
            <p className="muted">Save a dashboard to reopen chart settings here.</p>
          ) : (
            <div className="saved-list">
              {savedDashboards.map((dashboard) => (
                <button key={dashboard.id} type="button" onClick={() => loadDashboard(dashboard)}>
                  <span>{dashboard.name}</span>
                  <small>{dashboard.chartType} chart</small>
                </button>
              ))}
            </div>
          )}
        </section>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Structured visualization workflow</p>
            <h1>Build dashboards from raw data in a few clicks.</h1>
          </div>
          <div className="topbar-actions">
            <button type="button" className="secondary" onClick={exportCsv}>Export CSV</button>
            <button type="button" className="primary" onClick={exportSvg}>Export SVG</button>
          </div>
        </header>

        <section className="metric-grid" aria-label="Dataset metrics">
          <div className="metric">
            <small>Rows</small>
            <strong>{filteredRows.length}</strong>
            <span>{rows.length} total</span>
          </div>
          <div className="metric">
            <small>Columns</small>
            <strong>{columns.length}</strong>
            <span>{numericColumns.length} numeric</span>
          </div>
          {totals.slice(0, 2).map((item) => (
            <div className="metric" key={item.label}>
              <small>{item.label}</small>
              <strong>{compact(item.value)}</strong>
              <span>{compact(item.average)} avg</span>
            </div>
          ))}
        </section>

        <section className="content-grid">
          <div className="left-column">
            <section className="panel upload-panel" id="upload">
              <div className="section-title">
                <span>Data Source</span>
                <small>{fileName}</small>
              </div>
              <label className="drop-zone">
                <input type="file" accept=".csv,.tsv,.txt" onChange={handleFile} />
                <span className="drop-icon">UP</span>
                <strong>Upload CSV or TSV data</strong>
                <small>Excel support can be added with an XLSX parser dependency.</small>
              </label>
            </section>

            <section className="panel controls-panel" id="builder">
              <div className="section-title">
                <span>Chart Builder</span>
                <small>{chartType}</small>
              </div>

              <label>
                Dashboard name
                <input value={dashboardName} onChange={(event) => setDashboardName(event.target.value)} />
              </label>

              <div className="segmented" role="tablist" aria-label="Chart type">
                {chartTypes.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    className={chartType === type.value ? 'active' : ''}
                    onClick={() => setChartType(type.value)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <label>
                  X axis
                  <select value={xAxis} onChange={(event) => setXAxis(event.target.value)}>
                    {columns.map((column) => <option key={column.name}>{column.name}</option>)}
                  </select>
                </label>
                <label>
                  Y metric
                  <select value={yAxis} onChange={(event) => setYAxis(event.target.value)}>
                    {numericColumns.map((column) => <option key={column.name}>{column.name}</option>)}
                  </select>
                </label>
                <label>
                  Series
                  <select value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>
                    {categoryColumns.map((column) => <option key={column.name}>{column.name}</option>)}
                  </select>
                </label>
                <label>
                  Filter column
                  <select value={filterColumn} onChange={(event) => {
                    setFilterColumn(event.target.value)
                    setFilterValue('All')
                  }}>
                    {categoryColumns.map((column) => <option key={column.name}>{column.name}</option>)}
                  </select>
                </label>
                <label>
                  Filter value
                  <select value={filterValue} onChange={(event) => setFilterValue(event.target.value)}>
                    <option>All</option>
                    {activeFilterValues.map((value) => <option key={value}>{value}</option>)}
                  </select>
                </label>
              </div>

              <button type="button" className="primary wide" onClick={saveDashboard}>Save dashboard</button>
            </section>

            <section className="panel" id="profile">
              <div className="section-title">
                <span>Column Profile</span>
                <small>quality and type</small>
              </div>
              <div className="profile-list">
                {columns.map((column) => (
                  <div className="profile-row" key={column.name}>
                    <div>
                      <strong>{column.name}</strong>
                      <small>{column.kind} · {column.unique} unique</small>
                    </div>
                    <span>{Math.round((column.filled / rows.length) * 100)}%</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="main-column">
            <section className="panel chart-panel" ref={chartRef}>
              <div className="section-title">
                <span>{dashboardName}</span>
                <small>{filteredRows.length} rows visualized</small>
              </div>
              <Chart rows={filteredRows} type={chartType} xAxis={xAxis} yAxis={yAxis} groupBy={groupBy} />
            </section>

            <section className="panel insight-panel">
              <div className="section-title">
                <span>Insights</span>
                <small>auto summary</small>
              </div>
              <Insights rows={filteredRows} xAxis={xAxis} yAxis={yAxis} groupBy={groupBy} />
            </section>

            <section className="panel table-panel">
              <div className="section-title">
                <span>Data Preview</span>
                <small>first 12 rows</small>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>{columns.map((column) => <th key={column.name}>{column.name}</th>)}</tr>
                  </thead>
                  <tbody>
                    {filteredRows.slice(0, 12).map((row, index) => (
                      <tr key={`${row[xAxis]}-${index}`}>
                        {columns.map((column) => <td key={column.name}>{row[column.name]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </section>
      </section>
    </main>
  )
}

function aggregate(rows: Row[], xAxis: string, yAxis: string, groupBy: string) {
  const map = new Map<string, { x: string; group: string; value: number; count: number }>()
  rows.forEach((row) => {
    const x = row[xAxis] || 'Unknown'
    const group = row[groupBy] || 'Series'
    const key = `${x}__${group}`
    const current = map.get(key) ?? { x, group, value: 0, count: 0 }
    current.value += toNumber(row[yAxis]) ?? 0
    current.count += 1
    map.set(key, current)
  })
  return Array.from(map.values())
}

function Chart({ rows, type, xAxis, yAxis, groupBy }: { rows: Row[]; type: ChartType; xAxis: string; yAxis: string; groupBy: string }) {
  const data = aggregate(rows, xAxis, yAxis, groupBy)
  const xValues = Array.from(new Set(data.map((item) => item.x)))
  const groups = Array.from(new Set(data.map((item) => item.group)))
  const maxValue = Math.max(...data.map((item) => item.value), 1)
  const width = 860
  const height = 430
  const chartLeft = 64
  const chartTop = 34
  const chartWidth = 738
  const chartHeight = 318
  const xStep = chartWidth / Math.max(xValues.length, 1)

  if (!rows.length) {
    return <div className="empty-state">Upload or filter data to render the chart.</div>
  }

  if (type === 'pie') {
    return <PieChart data={data} yAxis={yAxis} />
  }

  if (type === 'histogram') {
    return <Histogram rows={rows} yAxis={yAxis} />
  }

  if (type === 'heatmap') {
    return <Heatmap data={data} xValues={xValues} groups={groups} maxValue={maxValue} />
  }

  return (
    <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${type} chart for ${yAxis}`}>
      <rect x="0" y="0" width={width} height={height} rx="8" fill="#ffffff" />
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
        const y = chartTop + chartHeight - tick * chartHeight
        return (
          <g key={tick}>
            <line x1={chartLeft} x2={chartLeft + chartWidth} y1={y} y2={y} stroke="#e5e7eb" />
            <text x={chartLeft - 12} y={y + 4} textAnchor="end" fontSize="12" fill="#64748b">{compact(maxValue * tick)}</text>
          </g>
        )
      })}
      {type === 'bar' && groups.map((group, groupIndex) => (
        <g key={group}>
          {xValues.map((x, index) => {
            const point = data.find((item) => item.x === x && item.group === group)
            const value = point?.value ?? 0
            const barWidth = Math.max(8, (xStep - 16) / Math.max(groups.length, 1))
            const xPosition = chartLeft + index * xStep + 8 + groupIndex * barWidth
            const barHeight = (value / maxValue) * chartHeight
            return <rect key={x} x={xPosition} y={chartTop + chartHeight - barHeight} width={barWidth - 3} height={barHeight} rx="5" fill={palette[groupIndex % palette.length]} />
          })}
        </g>
      ))}
      {(type === 'line' || type === 'area' || type === 'scatter') && groups.map((group, groupIndex) => {
        const points = xValues.map((x, index) => {
          const value = data.find((item) => item.x === x && item.group === group)?.value ?? 0
          return {
            x: chartLeft + index * xStep + xStep / 2,
            y: chartTop + chartHeight - (value / maxValue) * chartHeight,
            value,
          }
        })
        const line = points.map((point) => `${point.x},${point.y}`).join(' ')
        const area = `${chartLeft + xStep / 2},${chartTop + chartHeight} ${line} ${chartLeft + (xValues.length - 0.5) * xStep},${chartTop + chartHeight}`
        return (
          <g key={group}>
            {type === 'area' && <polygon points={area} fill={palette[groupIndex % palette.length]} opacity="0.14" />}
            {type !== 'scatter' && <polyline points={line} fill="none" stroke={palette[groupIndex % palette.length]} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
            {points.map((point) => <circle key={`${group}-${point.x}`} cx={point.x} cy={point.y} r={type === 'scatter' ? 7 : 4} fill={palette[groupIndex % palette.length]} />)}
          </g>
        )
      })}
      {xValues.map((x, index) => (
        <text key={x} x={chartLeft + index * xStep + xStep / 2} y={chartTop + chartHeight + 28} textAnchor="middle" fontSize="12" fill="#475569">{x}</text>
      ))}
      <Legend groups={groups} x={chartLeft} y={396} />
    </svg>
  )
}

function PieChart({ data, yAxis }: { data: ReturnType<typeof aggregate>; yAxis: string }) {
  const grouped = Array.from(data.reduce((map, item) => map.set(item.group, (map.get(item.group) ?? 0) + item.value), new Map<string, number>()))
  const total = grouped.reduce((sum, [, value]) => sum + value, 0) || 1
  let start = -90

  return (
    <svg className="chart-svg" viewBox="0 0 860 430" role="img" aria-label={`Pie chart for ${yAxis}`}>
      <rect x="0" y="0" width="860" height="430" rx="8" fill="#ffffff" />
      {grouped.map(([label, value], index) => {
        const angle = (value / total) * 360
        const end = start + angle
        const path = describeArc(300, 210, 145, start, end)
        start = end
        return <path key={label} d={path} fill={palette[index % palette.length]} />
      })}
      <circle cx="300" cy="210" r="78" fill="#ffffff" />
      <text x="300" y="204" textAnchor="middle" fontSize="16" fontWeight="700" fill="#0f172a">{compact(total)}</text>
      <text x="300" y="228" textAnchor="middle" fontSize="12" fill="#64748b">total {yAxis}</text>
      <Legend groups={grouped.map(([label]) => label)} x={540} y={122} vertical />
    </svg>
  )
}

function Histogram({ rows, yAxis }: { rows: Row[]; yAxis: string }) {
  const values = rows.map((row) => toNumber(row[yAxis])).filter((value): value is number => value !== null)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const buckets = Array.from({ length: 8 }, (_, index) => ({ label: `${compact(min + ((max - min) / 8) * index)}`, count: 0 }))
  values.forEach((value) => {
    const bucket = Math.min(7, Math.floor(((value - min) / Math.max(max - min, 1)) * 8))
    buckets[bucket].count += 1
  })
  const maxCount = Math.max(...buckets.map((bucket) => bucket.count), 1)

  return (
    <svg className="chart-svg" viewBox="0 0 860 430" role="img" aria-label={`Histogram for ${yAxis}`}>
      <rect x="0" y="0" width="860" height="430" rx="8" fill="#ffffff" />
      {buckets.map((bucket, index) => {
        const barHeight = (bucket.count / maxCount) * 292
        return (
          <g key={bucket.label}>
            <rect x={76 + index * 92} y={346 - barHeight} width="66" height={barHeight} rx="6" fill={palette[index % palette.length]} />
            <text x={109 + index * 92} y="376" textAnchor="middle" fontSize="12" fill="#475569">{bucket.label}</text>
            <text x={109 + index * 92} y={336 - barHeight} textAnchor="middle" fontSize="12" fill="#0f172a">{bucket.count}</text>
          </g>
        )
      })}
    </svg>
  )
}

function Heatmap({ data, xValues, groups, maxValue }: { data: ReturnType<typeof aggregate>; xValues: string[]; groups: string[]; maxValue: number }) {
  const cellWidth = 680 / Math.max(xValues.length, 1)
  const cellHeight = 250 / Math.max(groups.length, 1)

  return (
    <svg className="chart-svg" viewBox="0 0 860 430" role="img" aria-label="Heatmap chart">
      <rect x="0" y="0" width="860" height="430" rx="8" fill="#ffffff" />
      {groups.map((group, groupIndex) => (
        <g key={group}>
          <text x="58" y={88 + groupIndex * cellHeight + cellHeight / 2} textAnchor="end" fontSize="12" fill="#475569">{group}</text>
          {xValues.map((x, index) => {
            const value = data.find((item) => item.x === x && item.group === group)?.value ?? 0
            const opacity = 0.16 + (value / maxValue) * 0.84
            return <rect key={x} x={74 + index * cellWidth} y={62 + groupIndex * cellHeight} width={cellWidth - 4} height={cellHeight - 4} rx="5" fill="#2563eb" opacity={opacity} />
          })}
        </g>
      ))}
      {xValues.map((x, index) => <text key={x} x={74 + index * cellWidth + cellWidth / 2} y="346" textAnchor="middle" fontSize="12" fill="#475569">{x}</text>)}
    </svg>
  )
}

function Legend({ groups, x, y, vertical = false }: { groups: string[]; x: number; y: number; vertical?: boolean }) {
  return (
    <g>
      {groups.slice(0, 8).map((group, index) => (
        <g key={group} transform={`translate(${x + (vertical ? 0 : index * 118)}, ${y + (vertical ? index * 30 : 0)})`}>
          <rect width="12" height="12" rx="3" fill={palette[index % palette.length]} />
          <text x="18" y="11" fontSize="12" fill="#475569">{group}</text>
        </g>
      ))}
    </g>
  )
}

function Insights({ rows, xAxis, yAxis, groupBy }: { rows: Row[]; xAxis: string; yAxis: string; groupBy: string }) {
  const data = aggregate(rows, xAxis, yAxis, groupBy)
  const sorted = [...data].sort((a, b) => b.value - a.value)
  const top = sorted[0]
  const bottom = sorted[sorted.length - 1]
  const average = data.reduce((sum, item) => sum + item.value, 0) / Math.max(data.length, 1)

  return (
    <div className="insight-grid">
      <div>
        <small>Top segment</small>
        <strong>{top ? `${top.group} · ${top.x}` : 'No data'}</strong>
        <span>{top ? compact(top.value) : '0'}</span>
      </div>
      <div>
        <small>Lowest segment</small>
        <strong>{bottom ? `${bottom.group} · ${bottom.x}` : 'No data'}</strong>
        <span>{bottom ? compact(bottom.value) : '0'}</span>
      </div>
      <div>
        <small>Average point</small>
        <strong>{compact(average)}</strong>
        <span>{data.length} plotted points</span>
      </div>
    </div>
  )
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`
}

function polarToCartesian(cx: number, cy: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  }
}

export default App
