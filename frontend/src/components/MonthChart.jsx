import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function MonthChart({ data }) {
  if (!data?.length) {
    return null;
  }

  return (
    <div className="chart-panel" data-testid="month-chart">
      <h3>Daily average over the period</h3>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="rgba(197, 180, 227, 0.15)" strokeDasharray="4 4" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#a39bb8', fontSize: 12 }}
              tickFormatter={(value) => value.slice(5)}
            />
            <YAxis
              tick={{ fill: '#a39bb8', fontSize: 12 }}
              domain={['auto', 'auto']}
              unit=" "
            />
            <Tooltip
              contentStyle={{
                background: '#1c1c28',
                border: '1px solid rgba(197, 180, 227, 0.22)',
                borderRadius: 12,
              }}
              labelStyle={{ color: '#c5b4e3' }}
              formatter={(value) => [`${value} mg/dl`, 'Average']}
            />
            <Line
              type="monotone"
              dataKey="average"
              stroke="#f5d76e"
              strokeWidth={2.5}
              dot={{ r: 3, fill: '#f5d76e' }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
