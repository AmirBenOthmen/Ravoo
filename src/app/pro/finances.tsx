import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'

import { EarnCard, Metric } from '../../components/parts'
import { Screen } from '../../components/layout'
import { Button, Field, Icon } from '../../components/ui'
import { weekDates } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'

const csvCell = (value: string | number) => {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export default function FinancesScreen() {
  const {
    appts,
    expenses,
    addExpense,
    removeExpense,
    payouts,
    addPayout,
    showToast,
    go,
  } = useStore()
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')

  const services = appts.filter((appt) => !appt.kind)
  const collected = services
    .filter((appt) => appt.status === 'Done')
    .reduce((sum, appt) => sum + appt.price, 0)
  const upcoming = services
    .filter((appt) => ['Confirmed', 'In progress'].includes(appt.status))
    .reduce((sum, appt) => sum + appt.price, 0)
  const fee = Math.round((collected + upcoming) * 0.03)
  const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const net = collected + upcoming - fee - spent
  // One payout request per week.
  const weekStart = weekDates[0].toISOString().slice(0, 10)
  const paidThisWeek = payouts.some(
    (payout) => payout.status === 'Processing' && payout.date >= weekStart,
  )
  const payable = Math.max(0, collected - fee)

  const exportCsv = async () => {
    const header = 'Client,Service,Day,Time,Price (DT),Status'
    const lines = services.map((appt) =>
      [appt.client, appt.service, appt.day, appt.time, appt.price, appt.status]
        .map(csvCell)
        .join(','),
    )
    const csv = [header, ...lines].join('\n')

    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ravoo-bookings.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      showToast('CSV exported')
      return
    }

    try {
      const file = new File(Paths.cache, 'ravoo-bookings.csv')
      if (file.exists) file.delete()
      file.create()
      await file.write(csv)
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'text/csv',
          dialogTitle: 'Ravoo bookings',
          UTI: 'public.comma-separated-values-text',
        })
      }
      showToast('CSV exported')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not export CSV')
    }
  }

  const submitExpense = () => {
    const value = Number(amount)
    if (!label.trim() || !value) {
      showToast('Add a label and amount')
      return
    }
    addExpense({ label: label.trim(), amount: value })
    setLabel('')
    setAmount('')
    showToast('Expense added')
  }

  return (
    <Screen
      current="finances"
      nav="pro"
      title="Earnings"
      onBack={() => go('dashboard')}
      contentStyle={{ paddingHorizontal: 18 }}
    >
      <EarnCard
        label="Net this week"
        amount={net}
        sub="After 3% fee and expenses"
      />

      <View style={styles.metrics}>
        <Metric icon="money" value={`${collected} DT`} label="collected" />
        <Metric icon="clock" value={`${upcoming} DT`} label="upcoming" />
        <Metric icon="card" value={`${fee} DT`} label="platform fee" />
      </View>

      <View style={styles.actions}>
        <Button
          label={paidThisWeek ? 'Payout requested' : 'Request payout'}
          variant={paidThisWeek ? 'soft' : 'primary'}
          small
          style={{ flex: 1 }}
          onPress={() => {
            if (paidThisWeek) {
              showToast('Payout already requested this week')
              return
            }
            if (payable <= 0) {
              showToast('Nothing to pay out yet. Complete some appointments first.')
              return
            }
            addPayout({ date: new Date().toISOString().slice(0, 10), amount: payable, status: 'Processing' })
            showToast(`Payout of ${payable} DT requested`)
          }}
        />
        <Button
          label="Export CSV"
          variant="soft"
          small
          style={{ flex: 1 }}
          onPress={exportCsv}
        />
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Expenses</Text>
        <Text style={styles.sectionMeta}>{spent} DT</Text>
      </View>

      <View style={styles.list}>
        {expenses.length === 0 ? (
          <Text style={styles.emptyText}>No expenses recorded this week.</Text>
        ) : (
          expenses.map((expense, index) => (
            <View
              key={`${expense.label}-${index}`}
              style={[styles.row, index > 0 && styles.rowBorder]}
            >
              <Text style={styles.rowLabel} numberOfLines={1}>
                {expense.label}
              </Text>
              <Text style={styles.rowValue}>-{expense.amount} DT</Text>
              <Pressable onPress={() => removeExpense(index)} hitSlop={8}>
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}

        <View style={[styles.expenseForm, expenses.length > 0 && styles.rowBorder]}>
          <View style={{ flex: 1.5 }}>
            <Field
              placeholder="Expense"
              value={label}
              onChangeText={setLabel}
            />
          </View>
          <View style={{ flex: 0.7 }}>
            <Field
              placeholder="DT"
              value={amount}
              onChangeText={setAmount}
              keyboardType="number-pad"
            />
          </View>
          <Button
            label="Add"
            variant="soft"
            small
            style={{ marginBottom: 1 }}
            onPress={submitExpense}
          />
        </View>
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Payouts</Text>
      </View>

      <View style={styles.list}>
        {payouts.map((payout, index) => (
          <View
            key={`${payout.date}-${index}`}
            style={[styles.row, index > 0 && styles.rowBorder]}
          >
            <Text style={styles.rowLabel}>{payout.date}</Text>
            <Text style={styles.rowValue}>{payout.amount} DT</Text>
            <View
              style={[
                styles.payoutStatus,
                payout.status === 'Processing' && { backgroundColor: colors.amberSoft },
              ]}
            >
              <Text
                style={[
                  styles.payoutStatusText,
                  payout.status === 'Processing' && { color: colors.amber },
                ]}
              >
                {payout.status === 'Processing' ? 'Processing' : 'Paid'}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Transactions</Text>
      </View>

      <View style={styles.list}>
        {services.filter((appt) => appt.status === 'Done').length === 0 ? (
          <Text style={styles.emptyText}>Completed bookings will show up here.</Text>
        ) : (
          services
            .filter((appt) => appt.status === 'Done')
            .map((appt, index) => (
              <View
                key={String(appt.id)}
                style={[styles.row, index > 0 && styles.rowBorder]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {appt.client} · {appt.service}
                  </Text>
                  <Text style={styles.rowSub}>{appt.day}</Text>
                </View>
                <Text style={[styles.rowValue, { color: colors.green }]}>
                  +{appt.price} DT
                </Text>
              </View>
            ))
        )}
      </View>

      <View style={styles.note}>
        <Icon name="shield" size={15} color={colors.violet} />
        <Text style={styles.noteText}>
          Payouts arrive 2 business days after you request them. The 3% platform
          fee covers payments and support.
        </Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 13 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  sectionMeta: { fontFamily: fonts.medium, fontSize: 10, color: colors.muted },
  list: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...softShadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 13,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 10, color: colors.ink },
  rowValue: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  rowSub: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  remove: { fontFamily: fonts.bold, fontSize: 8, color: colors.coral },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.muted,
    padding: 15,
  },
  expenseForm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 11,
  },
  payoutStatus: {
    backgroundColor: colors.greenSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  payoutStatusText: { fontFamily: fonts.extrabold, fontSize: 7, color: colors.green },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.violetSoft,
    borderRadius: radius.md,
    padding: 13,
    marginTop: 18,
  },
  noteText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 15,
    color: colors.muted,
  },
})
