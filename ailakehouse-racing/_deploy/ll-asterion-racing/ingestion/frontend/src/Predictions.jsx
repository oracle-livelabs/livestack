import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Feedback, Title, useData } from './data';
import { Records } from './Operations';

export default function Predictions() {
  const [horizon, setHorizon] = useState('5');
  const [session, setSession] = useState('T-203-AR-01');
  const predictions = useData('/api/operations/predictions?' + new URLSearchParams({ horizon, session }));
  const capacity = useData('/api/operations/logistics?design=B');
  const [phase, setPhase] = useState('all');
  const rows = predictions.data?.rows.filter(row => phase === 'all' || row.elapsed_min >= Number(phase));
  return <>
    <Title section="Serve AI" description="Review coolant and over-limit predictions at different horizons using Oracle Machine Learning models trained on earlier races and tests.">Cooling and Readiness Predictions</Title>
    <section className="panel">
      <h2>Thermal forecast and risk</h2>
      <div className="controls"><label>Evaluation session <select value={session} onChange={event => setSession(event.target.value)}>
        <option value="T-203-AR-01">Hot-track evaluation · AR-01</option>
        <option value="T-203-AR-02">Hot-track evaluation · AR-02</option>
        <option value="R-236-AR-01">Highland sprint · AR-01</option>
        <option value="R-236-AR-02">Highland sprint · AR-02</option>
        <option value="PREV-AR-02">Completed race · AR-02</option>
      </select></label><label>Forecast horizon <select value={horizon} onChange={event => setHorizon(event.target.value)}>
        <option value="1">1 minute</option><option value="5">5 minutes</option><option value="10">10 minutes</option>
      </select></label></div>
      <Feedback result={predictions} />
      {rows?.length > 0 && <>
        <div className="controls"><label>Race window <select value={phase} onChange={event => setPhase(event.target.value)}>
          <option value="all">Full race</option><option value="40">Minute 40 onward</option><option value="60">Minute 60 onward</option>
        </select></label></div>
        <div role="img" aria-label={`Predicted and observed temperature ${horizon} minute forecast`}>
          <ResponsiveContainer width="100%" height={285}>
            <LineChart data={rows}>
              <CartesianGrid stroke="#2c3b3a" vertical={false} /><XAxis dataKey="elapsed_min" unit="m" /><YAxis domain={['auto', 'auto']} unit="°" />
              <ReferenceLine y={rows[0].temp_limit_c} stroke="#ff9a82" strokeDasharray="6 4" />
              <Tooltip contentStyle={{ background: '#263332', border: 0 }} /><Legend />
              <Line dataKey="predicted_c" name="Predicted coolant °C" stroke="#d5ef72" dot={false} />
              <Line dataKey="future_c" name={`Observed ${horizon}-minute value °C`} stroke="#77d2ee" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <Records rows={[...rows].filter(row => row.risk != null).sort((a, b) => b.risk - a.risk).slice(0, 10)} columns={[
          ['elapsed_min', 'Elapsed minute'], ['coolant_c', 'Current °C'], ['predicted_c', 'Predicted °C'],
          ['future_c', 'Observed °C'], ['risk', 'Over-limit probability', row => Math.round(row.risk * 100) + '%'],
        ]} />
        <h3>Thermal regimes</h3>
        <Records rows={predictions.data.regimes} columns={[
          ['regime_id', 'Cluster'], ['samples', 'Samples'], ['mean_c', 'Mean coolant °C'],
          ['mean_power', 'Mean requested power %'], ['mean_rise', 'Mean rise °C per minute'],
        ]} />
        <h3>Oracle models</h3><Records rows={predictions.data.models} columns={[
          ['model_name', 'Model'], ['mining_function', 'Mining function'], ['algorithm', 'Algorithm'],
        ]} />
      </>}
    </section>
    <section className="panel"><h2>Design B site capacity</h2><Feedback result={capacity} />
      {capacity.data && <Records rows={capacity.data} columns={[
        ['site_name', 'Site'], ['available', 'Free', row => row.available - row.reserved], ['reserved', 'Reserved'],
      ]} />}
    </section>
  </>;
}
