import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'

import { fetchMessages, sendMessage, type ThreadRef } from '../lib/api'
import { signInWithEmail, signUpWithEmail } from '../lib/auth'
import { statusFlow, statusSteps } from '../lib/demo'
import { toMinutes, todayIndex, weekDays } from '../lib/dates'
import { useStore } from '../lib/store'
import { colors, fonts, radius, softShadow } from '../lib/theme'
import type { Appt, ClientData, Message, PortfolioItem, Review, Service } from '../lib/types'
import {
  Avatar,
  Button,
  Field,
  Icon,
  Segmented,
  Sheet,
  StatusBadge,
  Toggle,
} from './ui'

/* -------------------------------------------------------------------------- */
/*  Login                                                                     */
/* -------------------------------------------------------------------------- */

export function LoginSheet() {
  const { loginOpen, closeLogin, completeLogin, showToast } = useStore()
  const [isSignUp, setIsSignUp] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'client' | 'pro'>('client')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  useEffect(() => {
    if (loginOpen) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setErrorMsg(null)
      setInfoMsg(null)
      setLoading(false)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [loginOpen])

  const valid =
    /\S+@\S+\.\S+/.test(email) &&
    password.length >= 6 &&
    (!isSignUp || fullName.trim().length > 0)

  const submit = async () => {
    if (!valid || loading) return
    setLoading(true)
    setErrorMsg(null)
    setInfoMsg(null)

    const result = isSignUp
      ? await signUpWithEmail(email.trim(), password, fullName.trim(), role)
      : await signInWithEmail(email.trim(), password)
    setLoading(false)
    if (result.error) {
      setErrorMsg(result.error)
      return
    }
    if (result.user) {
      setPassword('')
      completeLogin(result.user)
      showToast(isSignUp ? `Welcome to Ravoo, ${result.user.fullName.split(' ')[0]}!` : 'Signed in')
    }
  }

  /** Signs in to one of the seeded demo accounts (see server/src/seed.js). */
  const demo = async (account: 'client' | 'pro') => {
    if (loading) return
    setLoading(true)
    setErrorMsg(null)
    const result = await signInWithEmail(
      account === 'pro' ? 'sami@ravoo.tn' : 'leila@ravoo.tn',
      'ravoo123',
    )
    setLoading(false)
    if (result.error) {
      setErrorMsg(`${result.error}. Run "npm run seed" in the server folder.`)
      return
    }
    completeLogin(result.user)
    showToast(account === 'pro' ? 'Signed in as Sami (pro demo)' : 'Signed in as Leila (client demo)')
  }

  return (
    <Sheet visible={loginOpen} onClose={closeLogin}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.loginTabs}>
          <Button
            label="Sign in"
            variant={!isSignUp ? 'primary' : 'soft'}
            small
            wide
            style={{ flex: 1 }}
            onPress={() => {
              setIsSignUp(false)
              setErrorMsg(null)
            }}
          />
          <Button
            label="Create account"
            variant={isSignUp ? 'primary' : 'soft'}
            small
            wide
            style={{ flex: 1 }}
            onPress={() => {
              setIsSignUp(true)
              setErrorMsg(null)
            }}
          />
        </View>

        <Text style={styles.sheetTitle}>{isSignUp ? 'Create account' : 'Welcome back'}</Text>
        <Text style={styles.sheetSub}>
          {isSignUp
            ? 'Sign up to book appointments, manage your business, and more.'
            : 'Sign in with your email and password to continue.'}
        </Text>

        {errorMsg ? <Banner tone="error" text={errorMsg} /> : null}
        {infoMsg ? <Banner tone="info" text={infoMsg} /> : null}

        {isSignUp ? (
          <>
            <View style={{ marginBottom: 10 }}>
              <Field
                label="FULL NAME"
                placeholder="Leila Ben Salem"
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.roleRow}>
              <Button
                label="I'm a client"
                variant={role === 'client' ? 'primary' : 'soft'}
                small
                wide
                style={{ flex: 1 }}
                onPress={() => setRole('client')}
              />
              <Button
                label="I'm a professional"
                variant={role === 'pro' ? 'primary' : 'soft'}
                small
                wide
                style={{ flex: 1 }}
                onPress={() => setRole('pro')}
              />
            </View>
          </>
        ) : null}

        <View style={{ marginBottom: 10 }}>
          <Field
            label="EMAIL"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
        </View>
        <Field
          label="PASSWORD"
          placeholder="6+ characters"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          onSubmitEditing={submit}
        />

        <Button
          label={loading ? 'Connecting…' : isSignUp ? 'Create account' : 'Sign in'}
          wide
          loading={loading}
          disabled={!valid}
          style={{ marginTop: 16 }}
          onPress={submit}
        />

        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>or</Text>
          <View style={styles.orLine} />
        </View>

        <Text style={[styles.demoText, { marginBottom: 10 }]}>Try a demo account</Text>
        <View style={styles.roleRow}>
          <Button
            label="Demo client"
            variant="soft"
            small
            wide
            style={{ flex: 1 }}
            onPress={() => demo('client')}
          />
          <Button
            label="Demo pro"
            variant="soft"
            small
            wide
            style={{ flex: 1 }}
            onPress={() => demo('pro')}
          />
        </View>
        <Pressable onPress={closeLogin} style={{ paddingTop: 12, alignItems: 'center' }}>
          <Text style={styles.maybe}>Maybe later</Text>
        </Pressable>
        <View style={{ height: 12 }} />
      </ScrollView>
    </Sheet>
  )
}

function Banner({ tone, text }: { tone: 'error' | 'info'; text: string }) {
  const palette =
    tone === 'error'
      ? { bg: colors.redSoft, fg: colors.red }
      : { bg: colors.mintSoft, fg: colors.mintInk }
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]}>
      <Text style={[styles.bannerText, { color: palette.fg }]}>{text}</Text>
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/*  Services & prices                                                         */
/* -------------------------------------------------------------------------- */

export function ServicePricingSheet({
  visible,
  onClose,
}: {
  visible: boolean
  onClose: () => void
}) {
  const { services, publishServices } = useStore()
  const [draft, setDraft] = useState<Service[]>(services)

  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(services)
    }
  }, [visible, services])

  const update = (index: number, key: keyof Service, value: string) =>
    setDraft((prev) =>
      prev.map((service, i) =>
        i === index
          ? { ...service, [key]: key === 'price' ? Number(value) || 0 : value }
          : service,
      ),
    )

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="88%">
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.sheetTitle}>Services & prices</Text>
        <Text style={styles.sheetSub}>
          These prices appear on your public profile and booking page.
        </Text>

        {draft.map((service, index) => (
          <View key={`${index}-${service.id ?? ''}`} style={styles.serviceEditRow}>
            <TextInput
              value={service.name}
              onChangeText={(value) => update(index, 'name', value)}
              style={[styles.editInput, { flex: 1.4 }]}
              placeholder="Service"
              placeholderTextColor={colors.navInactive}
            />
            <TextInput
              value={service.duration}
              onChangeText={(value) => update(index, 'duration', value)}
              style={[styles.editInput, { flex: 0.8 }]}
              placeholder="45 min"
              placeholderTextColor={colors.navInactive}
            />
            <TextInput
              value={String(service.price)}
              onChangeText={(value) => update(index, 'price', value)}
              keyboardType="number-pad"
              style={[styles.editInput, { flex: 0.6 }]}
            />
            <Pressable onPress={() => setDraft((prev) => prev.filter((_, n) => n !== index))}>
              <Icon name="trash" size={17} color={colors.coral} />
            </Pressable>
          </View>
        ))}

        <Button
          label="Add service"
          icon="plus"
          variant="soft"
          wide
          style={{ marginTop: 12 }}
          onPress={() =>
            setDraft((prev) => [...prev, { name: 'New service', duration: '30 min', price: 30 }])
          }
        />

        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
          <Button
            label="Publish prices"
            small
            style={{ flex: 1 }}
            onPress={async () => {
              await publishServices(draft)
              onClose()
            }}
          />
        </View>
      </ScrollView>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Pro: appointment detail                                                   */
/* -------------------------------------------------------------------------- */

export function ApptSheet({
  appt,
  onClose,
  onEdit,
}: {
  appt: Appt | null
  onClose: () => void
  onEdit: (appt: Appt) => void
}) {
  const { upsertAppt, showToast } = useStore()
  const [messageOpen, setMessageOpen] = useState(false)
  if (!appt) return null

  const block = appt.kind === 'block'
  const open = !['Done', 'No-show', 'Cancelled'].includes(appt.status)
  const next = statusFlow[appt.status]
  const stepIndex = statusSteps.indexOf(
    appt.status as (typeof statusSteps)[number],
  )

  const update = (nextAppt: Appt, message: string) => {
    upsertAppt(nextAppt)
    showToast(message)
    if (['Cancelled', 'Done', 'No-show'].includes(nextAppt.status)) onClose()
  }

  return (
    <Sheet visible={Boolean(appt)} onClose={onClose} maxHeight="90%">
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.apptHead}>
          <Avatar name={block ? '–' : appt.client} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={styles.apptTitle}>{block ? 'Blocked time' : appt.client}</Text>
            <Text style={styles.apptService}>{appt.service}</Text>
          </View>
          <StatusBadge status={appt.status} />
        </View>

        <View style={styles.facts}>
          {[
            ['DAY', appt.day],
            ['TIME', appt.time],
            ['PRICE', block ? '–' : `${appt.price} DT`],
          ].map(([label, value]) => (
            <View key={label} style={styles.fact}>
              <Text style={styles.factLabel}>{label}</Text>
              <Text style={styles.factValue}>{value}</Text>
            </View>
          ))}
        </View>

        {appt.note ? (
          <View style={styles.note}>
            <Text style={styles.noteTitle}>Private note</Text>
            <Text style={styles.noteText}>{appt.note}</Text>
          </View>
        ) : null}

        {!block ? (
          <View style={styles.steps}>
            {statusSteps.map((step, index) => (
              <View key={step} style={styles.step}>
                <View style={[styles.stepDot, stepIndex >= index && styles.stepDotDone]} />
                <Text style={[styles.stepLabel, stepIndex >= index && styles.stepLabelDone]}>
                  {step}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {!block ? (
          <Button
            label="Message client"
            variant="soft"
            small
            icon="mail"
            style={{ marginVertical: 8 }}
            onPress={() => setMessageOpen(true)}
          />
        ) : null}

        {open && next && !block ? (
          <Button
            label={next[1]}
            wide
            onPress={() => update({ ...appt, status: next[0] }, `${appt.client} · ${next[0]}`)}
          />
        ) : null}

        {open ? (
          <View style={styles.sheetActions}>
            <Button
              label="Reschedule"
              variant="soft"
              small
              style={{ flex: 1 }}
              onPress={() => onEdit(appt)}
            />
            {!block && appt.status !== 'Pending' ? (
              <Button
                label="No-show"
                variant="soft"
                small
                style={{ flex: 1 }}
                onPress={() => update({ ...appt, status: 'No-show' }, 'Marked as no-show')}
              />
            ) : null}
            <Button
              label={block ? 'Unblock' : appt.status === 'Pending' ? 'Decline' : 'Cancel'}
              variant="danger"
              small
              style={{ flex: 1 }}
              onPress={() =>
                update(
                  { ...appt, status: 'Cancelled' },
                  block
                    ? 'Slot unblocked'
                    : appt.status === 'Pending'
                      ? 'Request declined'
                      : 'Booking cancelled',
                )
              }
            />
          </View>
        ) : (
          <Button label="Close" variant="soft" wide onPress={onClose} />
        )}
      </ScrollView>

      <MessageSheet
        visible={messageOpen}
        onClose={() => setMessageOpen(false)}
        recipientName={appt.client}
        subtitle={`${appt.service} · ${appt.day} at ${appt.time}`}
        thread={{ clientName: appt.client }}
        isPro={true}
      />
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Pro: create booking or block                                              */
/* -------------------------------------------------------------------------- */

export function ProBookingSheet({
  visible,
  mode,
  initial,
  presetClient,
  onClose,
}: {
  visible: boolean
  mode: 'booking' | 'block'
  initial?: Appt | null
  presetClient?: string
  onClose: () => void
}) {
  const { services, clients, upsertAppt, clientNotes, showToast } = useStore()
  const first = services[0]
  const [client, setClient] = useState('')
  const [service, setService] = useState(first?.name ?? '')
  const [day, setDay] = useState(weekDays[todayIndex] ?? weekDays[0])
  const [time, setTime] = useState('14:00')
  const [price, setPrice] = useState(first ? String(first.price) : '')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!visible) return
    /* eslint-disable react-hooks/set-state-in-effect */
    setClient(
      initial?.client && initial.kind !== 'block'
        ? initial.client
        : presetClient ?? '',
    )
    setService(initial?.service ?? first?.name ?? '')
    setDay(initial?.day ?? weekDays[todayIndex] ?? weekDays[0])
    setTime(initial?.time ?? '14:00')
    setPrice(String(initial?.price ?? first?.price ?? 0))
    setNote(initial?.note ?? '')
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [visible, initial, presetClient, first?.name, first?.price])

  const save = () => {
    const isBlock = mode === 'block'
    if (!isBlock && !client.trim()) {
      showToast('Add a client name first')
      return
    }
    if (!isBlock && !service) {
      showToast('Publish a service first (Profile → Services & prices)')
      return
    }
    const minutes = toMinutes(time)
    if (minutes < 0 || minutes >= 24 * 60) {
      showToast('Enter the time like 14:30')
      return
    }
    const clean = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
    upsertAppt({
      id: initial?.id ?? `new-${Date.now()}`,
      pro_id: initial?.pro_id,
      client: isBlock ? 'Blocked' : client.trim(),
      service: isBlock ? service || 'Personal time' : service,
      day,
      time: clean,
      price: isBlock ? 0 : Number(price) || 0,
      // Editing keeps the current status; new entries go straight in as confirmed.
      status: initial?.status ?? 'Confirmed',
      kind: isBlock ? 'block' : undefined,
      note: note.trim() || undefined,
    })
    showToast(isBlock ? 'Time blocked' : initial ? 'Appointment updated' : 'Booking saved to agenda')
    onClose()
  }

  const clientSuggestions = Array.from(
    new Set([...clients.map((item) => item.name), ...Object.keys(clientNotes)]),
  ).slice(0, 20)

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="90%">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.sheetTitle}>
          {mode === 'block' ? 'Block time' : initial ? 'Edit appointment' : 'New booking'}
        </Text>
        <Text style={styles.sheetSub}>
          {mode === 'block'
            ? 'Reserve a slot for a break, errand, or personal time.'
            : 'Add a client directly to your agenda.'}
        </Text>

        {mode === 'booking' ? (
          <>
            <Field label="CLIENT" placeholder="Client name" value={client} onChangeText={setClient} />
            {clientSuggestions.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {clientSuggestions.map((name) => (
                    <Pressable
                      key={name}
                      onPress={() => setClient(name)}
                      style={styles.suggestion}
                    >
                      <Text style={styles.suggestionText}>{name}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            ) : null}
          </>
        ) : null}

        <Text style={styles.label}>SERVICE</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(mode === 'block'
              ? ['Personal time', 'Lunch break', 'Errand']
              : services.map((item) => item.name)
            ).map((name) => (
              <Pressable
                key={name}
                onPress={() => {
                  setService(name)
                  const match = services.find((item) => item.name === name)
                  if (match) setPrice(String(match.price))
                }}
                style={[styles.option, service === name && styles.optionActive]}
              >
                <Text style={[styles.optionText, service === name && styles.optionTextActive]}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <Text style={styles.label}>DAY</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {weekDays.map((item) => (
              <Pressable
                key={item}
                onPress={() => setDay(item)}
                style={[styles.option, day === item && styles.optionActive]}
              >
                <Text style={[styles.optionText, day === item && styles.optionTextActive]}>
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={styles.formRow}>
          <View style={{ flex: 1 }}>
            <Field
              label="TIME (24H)"
              placeholder="14:00"
              value={time}
              onChangeText={setTime}
              keyboardType="numbers-and-punctuation"
            />
          </View>
          {mode === 'booking' ? (
            <View style={{ flex: 1 }}>
              <Field
                label="PRICE (DT)"
                value={price}
                onChangeText={setPrice}
                keyboardType="number-pad"
              />
            </View>
          ) : null}
        </View>

        <View style={{ marginTop: 10 }}>
          <Field
            label="PRIVATE NOTE"
            placeholder="Allergies, preferences…"
            value={note}
            onChangeText={setNote}
            multiline
            style={{ minHeight: 70, textAlignVertical: 'top' }}
          />
        </View>

        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
          <Button label="Save" small style={{ flex: 1 }} onPress={save} />
        </View>
      </ScrollView>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Client: settings editor                                                   */
/* -------------------------------------------------------------------------- */

const SETTINGS_TABS = ['Profile', 'Places', 'Payment', 'Garage', 'Preferences']

export function ClientSettingsSheet({
  visible,
  onClose,
  initialTab = 'Profile',
}: {
  visible: boolean
  onClose: () => void
  initialTab?: string
}) {
  const { clientData, saveClientData, showToast } = useStore()
  const [tab, setTab] = useState(initialTab)
  const [draft, setDraft] = useState<ClientData>(clientData)

  useEffect(() => {
    if (visible) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setDraft(clientData)
      setTab(initialTab)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, clientData])

  const patch = (next: Partial<ClientData>) => setDraft((prev) => ({ ...prev, ...next }))

  const save = () => {
    saveClientData(draft)
    showToast('Profile updated')
    onClose()
  }

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="92%">
      <Text style={styles.sheetTitle}>Your details</Text>
      <Text style={styles.sheetSub}>Everything here is saved on this device.</Text>
      <Segmented options={SETTINGS_TABS} value={tab} onChange={setTab} />
      <ScrollView
        style={{ marginTop: 14 }}
        contentContainerStyle={{ paddingBottom: 10 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'Profile' ? (
          <View style={{ gap: 10 }}>
            <Field label="FULL NAME" value={draft.name} onChangeText={(name) => patch({ name })} />
            <Field
              label="PHONE"
              value={draft.phone}
              onChangeText={(phone) => patch({ phone })}
              keyboardType="phone-pad"
            />
            <Field
              label="EMAIL"
              value={draft.email}
              onChangeText={(email) => patch({ email })}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>
        ) : null}

        {tab === 'Places' ? (
          <View style={{ gap: 10 }}>
            {draft.addresses.map((address, index) => (
              <View key={index} style={styles.savedItem}>
                <View style={styles.savedHead}>
                  <Text style={styles.savedTitle}>{address.label || 'Address'}</Text>
                  <Pressable
                    onPress={() =>
                      patch({ addresses: draft.addresses.filter((_, i) => i !== index) })
                    }
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
                <Field
                  label="LABEL"
                  value={address.label}
                  onChangeText={(label) =>
                    patch({
                      addresses: draft.addresses.map((item, i) =>
                        i === index ? { ...item, label } : item,
                      ),
                    })
                  }
                />
                <Field
                  label="ADDRESS"
                  value={address.address}
                  onChangeText={(value) =>
                    patch({
                      addresses: draft.addresses.map((item, i) =>
                        i === index ? { ...item, address: value } : item,
                      ),
                    })
                  }
                />
                <Field
                  label="NOTE"
                  value={address.note}
                  onChangeText={(note) =>
                    patch({
                      addresses: draft.addresses.map((item, i) =>
                        i === index ? { ...item, note } : item,
                      ),
                    })
                  }
                />
              </View>
            ))}
            <Button
              label="Add address"
              icon="plus"
              variant="soft"
              onPress={() =>
                patch({
                  addresses: [...draft.addresses, { label: 'Other', address: '', note: '' }],
                })
              }
            />
          </View>
        ) : null}

        {tab === 'Payment' ? (
          <View style={{ gap: 10 }}>
            {draft.payments.map((payment, index) => (
              <View key={index} style={[styles.savedItem, { borderLeftWidth: 3, borderLeftColor: colors.violet }]}>
                <View style={styles.savedHead}>
                  <Text style={styles.savedTitle}>
                    {payment.brand} ···· {payment.last4}
                  </Text>
                  <Pressable
                    onPress={() =>
                      patch({ payments: draft.payments.filter((_, i) => i !== index) })
                    }
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
                <Text style={styles.savedMeta}>Expires {payment.expiry}</Text>
              </View>
            ))}
            <View style={styles.savedItem}>
              <Text style={styles.savedTitle}>Pay at the salon</Text>
              <Text style={styles.savedMeta}>
                Ravoo doesn’t take payments in the app yet. You pay your professional
                directly, in cash or by card, after your appointment.
              </Text>
            </View>
          </View>
        ) : null}

        {tab === 'Garage' ? (
          <View style={{ gap: 10 }}>
            {draft.garage.map((vehicle, index) => (
              <View
                key={index}
                style={[styles.savedItem, { borderLeftWidth: 3, borderLeftColor: colors.mint }]}
              >
                <View style={styles.savedHead}>
                  <Text style={styles.savedTitle}>
                    {vehicle.brand} {vehicle.model}
                  </Text>
                  <Pressable
                    onPress={() => patch({ garage: draft.garage.filter((_, i) => i !== index) })}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
                <View style={styles.formRow}>
                  <Field
                    label="PLATE"
                    value={vehicle.plate}
                    onChangeText={(plate) =>
                      patch({
                        garage: draft.garage.map((item, i) =>
                          i === index ? { ...item, plate } : item,
                        ),
                      })
                    }
                  />
                  <Field
                    label="YEAR"
                    value={vehicle.year}
                    onChangeText={(year) =>
                      patch({
                        garage: draft.garage.map((item, i) =>
                          i === index ? { ...item, year } : item,
                        ),
                      })
                    }
                  />
                </View>
              </View>
            ))}
            <Button
              label="Add vehicle"
              icon="plus"
              variant="soft"
              onPress={() =>
                patch({
                  garage: [
                    ...draft.garage,
                    { brand: 'Peugeot', model: '208', plate: '', year: '2024' },
                  ],
                })
              }
            />
          </View>
        ) : null}

        {tab === 'Preferences' ? (
          <View style={{ gap: 8 }}>
            <Toggle
              label="Appointment reminders"
              description="A reminder the day before your booking."
              value={draft.notifications.reminders}
              onChange={(reminders) =>
                patch({ notifications: { ...draft.notifications, reminders } })
              }
            />
            <Toggle
              label="New work from pros"
              description="Updates when your favourite pros post."
              value={draft.notifications.newWork}
              onChange={(newWork) => patch({ notifications: { ...draft.notifications, newWork } })}
            />
            <Toggle
              label="Offers & promotions"
              description="Occasional deals near you."
              value={draft.notifications.promotions}
              onChange={(promotions) =>
                patch({ notifications: { ...draft.notifications, promotions } })
              }
            />
            <Text style={[styles.label, { marginTop: 12 }]}>LANGUAGE</Text>
            <View style={styles.languageGrid}>
              {['EN', 'FR', 'AR'].map((language) => (
                <Pressable
                  key={language}
                  onPress={() => patch({ language })}
                  style={[
                    styles.language,
                    draft.language === language && styles.languageActive,
                  ]}
                >
                  <Text style={styles.languageText}>{language}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.sheetActions}>
        <Button label="Close" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
        <Button label="Save changes" small style={{ flex: 1 }} onPress={save} />
      </View>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Pro: portfolio editor                                                     */
/* -------------------------------------------------------------------------- */

export function PortfolioEditorSheet({
  item,
  visible,
  onClose,
  onDelete,
}: {
  item: PortfolioItem | null
  visible: boolean
  onClose: () => void
  onDelete?: () => void
}) {
  const { portfolio, services, savePortfolio, showToast } = useStore()
  const isNew = !item

  const createBlank = (): PortfolioItem => ({
    id: `new-${Date.now()}`,
    image: '',
    images: [],
    caption: '',
    album: services[0]?.name ?? 'Work',
    service: services[0]?.name ?? '',
    price: services[0]?.price ?? 35,
    views: 0,
    saves: 0,
    bookings: 0,
  })

  const [draft, setDraft] = useState<PortfolioItem>(() => (item ? { ...item } : createBlank()))
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (!visible) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(item ? { ...item } : createBlank())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, item])

  const pickImage = async () => {
    if (picking) return
    setPicking(true)
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!permission.granted) {
          showToast('Photo access is needed to add portfolio images')
          return
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      })
      if (result.canceled || !result.assets?.[0]) return
      const asset = result.assets[0]
      const uri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri

      setDraft((prev) => ({
        ...prev,
        image: uri,
        images: [uri, ...(prev.images || []).filter((image) => image !== uri)],
      }))
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open your photos')
    } finally {
      setPicking(false)
    }
  }

  const save = () => {
    if (!draft.image) {
      showToast('Add a photo first')
      return
    }
    const next = portfolio.some((entry) => entry.id === draft.id)
      ? portfolio.map((entry) => (entry.id === draft.id ? draft : entry))
      : [draft, ...portfolio]
    savePortfolio(next)
    showToast(isNew ? 'Work added to your portfolio' : 'Portfolio updated')
    onClose()
  }

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="94%">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.editorHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle}>{isNew ? 'Add work' : 'Edit work'}</Text>
            <Text style={styles.sheetSub}>Show clients the detail behind your craft.</Text>
          </View>
          <Pressable onPress={onClose} style={styles.sheetCloseBtn}>
            <Icon name="close" size={16} color={colors.ink} />
          </Pressable>
        </View>

        <Pressable
          onPress={pickImage}
          style={[styles.uploader, draft.image ? styles.uploaderFilled : styles.uploaderEmpty]}
        >
          {draft.image ? (
            <>
              <Image
                source={{ uri: draft.image }}
                style={styles.uploaderImage}
                resizeMode="cover"
              />
              <View style={styles.uploadPill}>
                <Icon name="camera" size={14} color={colors.white} />
                <Text style={styles.uploadText}>Change photo</Text>
              </View>
            </>
          ) : (
            <View style={styles.uploaderEmptyContent}>
              <View style={styles.uploaderIconCircle}>
                <Icon name="camera" size={24} color={colors.violet} />
              </View>
              <Text style={styles.uploaderEmptyTitle}>Add photo</Text>
              <Text style={styles.uploaderEmptySub}>Tap to pick from your gallery</Text>
            </View>
          )}
        </Pressable>

        {!isNew ? (
          <View style={styles.performance}>
            {[
              ['VIEWS', draft.views],
              ['SAVES', draft.saves],
              ['BOOKINGS', draft.bookings],
            ].map(([label, value]) => (
              <View key={String(label)} style={styles.performanceItem}>
                <Text style={styles.performanceValue}>{value}</Text>
                <Text style={styles.performanceLabel}>{label}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Field
            label="CAPTION"
            value={draft.caption}
            onChangeText={(caption) => setDraft((prev) => ({ ...prev, caption }))}
            multiline
            style={{ minHeight: 68, textAlignVertical: 'top' }}
          />
          <Field
            label="ALBUM"
            value={draft.album}
            onChangeText={(album) => setDraft((prev) => ({ ...prev, album }))}
          />
          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Field
                label="SERVICE"
                value={draft.service}
                onChangeText={(service) => setDraft((prev) => ({ ...prev, service }))}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="PRICE (DT)"
                value={String(draft.price)}
                keyboardType="number-pad"
                onChangeText={(price) => setDraft((prev) => ({ ...prev, price: Number(price) || 0 }))}
              />
            </View>
          </View>
        </View>

        <View style={styles.sheetActions}>
          {onDelete ? (
            <Button
              label="Delete"
              variant="danger"
              small
              style={{ flex: 1 }}
              onPress={() => {
                onDelete()
                onClose()
              }}
            />
          ) : null}
          <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
          <Button label={isNew ? 'Add work' : 'Save work'} small style={{ flex: 1 }} onPress={save} />
        </View>
      </ScrollView>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Message Sheet (Contact client or pro)                                     */
/* -------------------------------------------------------------------------- */

export function MessageSheet({
  visible,
  onClose,
  recipientName,
  recipientPhone,
  recipientAvatar,
  subtitle,
  isPro = false,
  initialText = '',
  thread,
}: {
  visible: boolean
  onClose: () => void
  recipientName: string
  recipientPhone?: string
  recipientAvatar?: string
  subtitle?: string
  isPro?: boolean
  initialText?: string
  /** Which conversation to load: clients pass the pro id, pros the client name. */
  thread?: ThreadRef
}) {
  const { showToast, authenticated, openLogin } = useStore()
  const [text, setText] = useState(initialText)
  const [history, setHistory] = useState<Message[]>([])
  const [sending, setSending] = useState(false)
  const threadKey = thread ? `${thread.proId ?? ''}|${thread.clientName ?? ''}` : ''

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setText(initialText)
  }, [visible, initialText])

  // Load the conversation and keep it fresh while the sheet is open.
  useEffect(() => {
    if (!visible || !thread || !authenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHistory([])
      return
    }
    let active = true
    const load = () =>
      fetchMessages(thread).then((rows) => {
        if (active) setHistory(rows)
      })
    void load()
    const timer = setInterval(load, 8000)
    return () => {
      active = false
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, threadKey, authenticated])

  const chips = isPro
    ? [
        'Your appointment is confirmed! 👍',
        'Running 5 minutes behind, sorry! ⏳',
        'Ready for your session! ✂️',
        'Please call when you arrive 🚗',
      ]
    : [
        'Running 5 minutes late 🏃',
        'Can we push back 15 min? ⏰',
        'Is there parking nearby? 🚗',
        'I’m right outside! 👋',
      ]

  const cleanPhone = (recipientPhone || '').replace(/[^0-9+]/g, '')

  const handleCall = () => {
    if (!cleanPhone) {
      showToast('No phone number on file')
      return
    }
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      showToast('Could not open phone dialer')
    })
  }

  const handleSms = () => {
    if (!cleanPhone) {
      showToast('No phone number on file')
      return
    }
    const separator = Platform.OS === 'ios' ? '&' : '?'
    const bodyParam = text ? `${separator}body=${encodeURIComponent(text)}` : ''
    Linking.openURL(`sms:${cleanPhone}${bodyParam}`).catch(() => {
      showToast('Could not open SMS')
    })
  }

  const handleWhatsApp = () => {
    if (!cleanPhone) {
      showToast('No phone number on file')
      return
    }
    const intl = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : cleanPhone
    const textParam = text ? `?text=${encodeURIComponent(text)}` : ''
    Linking.openURL(`https://wa.me/${intl}${textParam}`).catch(() => {
      showToast('Could not open WhatsApp')
    })
  }

  const handleSendInApp = async () => {
    if (!text.trim() || sending) {
      if (!text.trim()) showToast('Type a message first')
      return
    }
    if (!authenticated) {
      onClose()
      openLogin(null)
      showToast('Sign in to send messages')
      return
    }
    if (!thread) {
      showToast('Messaging is not available here')
      return
    }
    setSending(true)
    const { message, error } = await sendMessage(thread, text.trim())
    setSending(false)
    if (!message) {
      showToast(error || 'Could not send the message')
      return
    }
    setHistory((prev) => [...prev, message])
    setText('')
    showToast(`Message sent to ${recipientName.split(' ')[0]}`)
  }

  const mySide = isPro ? 'pro' : 'client'

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="86%">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.msgHead}>
          {recipientAvatar ? (
            <Image source={{ uri: recipientAvatar }} style={styles.msgAvatar} />
          ) : (
            <Avatar name={recipientName} size={46} radiusValue={16} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.msgRecipient} numberOfLines={1}>
              {recipientName}
            </Text>
            <Text style={styles.msgSub} numberOfLines={1}>
              {subtitle || (recipientPhone ? recipientPhone : 'Direct message')}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.sheetCloseBtn}>
            <Icon name="close" size={16} color={colors.ink} />
          </Pressable>
        </View>

        {cleanPhone ? (
          <View style={styles.msgQuickChannels}>
            <Pressable style={styles.msgChannelBtn} onPress={handleCall}>
              <Icon name="phone" size={16} color={colors.violet} />
              <Text style={styles.msgChannelText}>Call</Text>
            </Pressable>
            <Pressable style={styles.msgChannelBtn} onPress={handleSms}>
              <Icon name="mail" size={16} color={colors.violet} />
              <Text style={styles.msgChannelText}>SMS</Text>
            </Pressable>
            <Pressable style={[styles.msgChannelBtn, styles.msgChannelWa]} onPress={handleWhatsApp}>
              <Icon name="megaphone" size={16} color="#128C7E" />
              <Text style={[styles.msgChannelText, { color: '#128C7E' }]}>WhatsApp</Text>
            </Pressable>
          </View>
        ) : null}

        {history.length > 0 ? (
          <View style={styles.msgHistory}>
            {history.slice(-30).map((message) => {
              const mine = message.sender === mySide
              return (
                <View
                  key={message.id}
                  style={[styles.msgBubble, mine ? styles.msgBubbleMine : styles.msgBubbleTheirs]}
                >
                  <Text style={[styles.msgBubbleText, mine && { color: colors.white }]}>
                    {message.text}
                  </Text>
                  <Text style={[styles.msgBubbleTime, mine && { color: 'rgba(255,255,255,0.75)' }]}>
                    {new Date(message.created_at).toLocaleString([], {
                      weekday: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              )
            })}
          </View>
        ) : null}

        <Text style={styles.label}>QUICK TEMPLATES</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {chips.map((chip) => (
              <Pressable
                key={chip}
                onPress={() => setText(chip)}
                style={[styles.msgChip, text === chip && styles.msgChipActive]}
              >
                <Text style={[styles.msgChipText, text === chip && styles.msgChipTextActive]}>
                  {chip}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={{ marginTop: 12 }}>
          <Field
            label="YOUR MESSAGE"
            placeholder={`Say something to ${recipientName.split(' ')[0]}…`}
            value={text}
            onChangeText={setText}
            multiline
            style={{ minHeight: 90, textAlignVertical: 'top' }}
          />
        </View>

        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
          <Button
            label="Send message"
            small
            loading={sending}
            style={{ flex: 1.5 }}
            onPress={handleSendInApp}
          />
        </View>
      </ScrollView>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  Review Sheet (Rate and review a pro)                                      */
/* -------------------------------------------------------------------------- */

export function ReviewSheet({
  visible,
  onClose,
  proId,
  proName,
  proAvatar,
  serviceName,
  onSubmitted,
}: {
  visible: boolean
  onClose: () => void
  proId: string
  proName: string
  proAvatar?: string
  serviceName?: string
  onSubmitted?: (review: Review) => void
}) {
  const { addReview, authenticated, openLogin, showToast } = useStore()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent! 🌟']

  const handleSubmit = async () => {
    if (!authenticated) {
      onClose()
      openLogin(null)
      showToast('Sign in to leave a review')
      return
    }
    if (!comment.trim()) {
      showToast('Please add a comment about your visit')
      return
    }
    setSubmitting(true)
    const created = await addReview(proId, {
      rating,
      comment: comment.trim(),
    })
    setSubmitting(false)
    if (created) {
      if (onSubmitted) onSubmitted(created)
      setComment('')
      onClose()
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} maxHeight="86%">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.msgHead}>
          {proAvatar ? (
            <Image source={{ uri: proAvatar }} style={styles.msgAvatar} />
          ) : (
            <Avatar name={proName} size={46} radiusValue={16} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.msgRecipient}>Rate your visit</Text>
            <Text style={styles.msgSub}>
              {serviceName ? `${serviceName} with ${proName}` : proName}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.sheetCloseBtn}>
            <Icon name="close" size={16} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.reviewStarsWrap}>
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', marginVertical: 12 }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)} hitSlop={8}>
                <Icon
                  name="star"
                  size={36}
                  color={star <= rating ? '#FFB800' : '#E0DEE8'}
                />
              </Pressable>
            ))}
          </View>
          <Text style={styles.reviewScoreLabel}>{labels[rating]}</Text>
        </View>

        <View style={{ marginTop: 14 }}>
          <Field
            label="YOUR REVIEW"
            placeholder="How was the haircut, style, cleanliness and welcome? Share your experience with the community…"
            value={comment}
            onChangeText={setComment}
            multiline
            style={{ minHeight: 90, textAlignVertical: 'top' }}
          />
        </View>

        <View style={styles.sheetActions}>
          <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={onClose} />
          <Button
            label="Submit review"
            small
            loading={submitting}
            style={{ flex: 1.5 }}
            onPress={handleSubmit}
          />
        </View>
      </ScrollView>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  loginTabs: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  sheetSub: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.muted, marginTop: 6, marginBottom: 16 },
  banner: { borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, marginBottom: 10 },
  bannerText: { fontFamily: fonts.semibold, fontSize: 11 },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  orLine: { flex: 1, height: 1, backgroundColor: colors.line },
  orText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.muted },
  demoText: { fontFamily: fonts.bold, fontSize: 11, color: colors.violet, textAlign: 'center' },
  maybe: { fontFamily: fonts.semibold, fontSize: 10, color: colors.muted },
  serviceEditRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  editInput: { height: 42, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: 10, paddingHorizontal: 9, fontFamily: fonts.medium, fontSize: 10, color: colors.ink, outlineStyle: 'none' as never },
  sheetActions: { flexDirection: 'row', gap: 9, marginTop: 16 },
  apptHead: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 },
  apptTitle: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink },
  apptService: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  facts: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: 14, paddingVertical: 12, marginBottom: 12 },
  fact: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.line },
  factLabel: { fontFamily: fonts.bold, fontSize: 7, color: colors.muted, letterSpacing: 0.5 },
  factValue: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink, marginTop: 4 },
  note: { backgroundColor: '#FFF8E8', borderRadius: 12, padding: 11, marginBottom: 12 },
  noteTitle: { fontFamily: fonts.bold, fontSize: 9, color: colors.ink },
  noteText: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 4 },
  steps: { flexDirection: 'row', marginBottom: 16, marginTop: 4 },
  step: { flex: 1, alignItems: 'center', gap: 5 },
  stepDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white },
  stepDotDone: { backgroundColor: colors.violet, borderColor: colors.violet },
  stepLabel: { fontFamily: fonts.medium, fontSize: 7, color: colors.muted },
  stepLabelDone: { fontFamily: fonts.bold, color: colors.ink },
  label: { fontFamily: fonts.extrabold, fontSize: 8, letterSpacing: 0.3, color: colors.muted, marginTop: 14 },
  option: { backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill },
  optionActive: { backgroundColor: colors.ink },
  optionText: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  optionTextActive: { color: colors.white },
  suggestion: { backgroundColor: colors.violetSoft, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill },
  suggestionText: { fontFamily: fonts.bold, fontSize: 9, color: colors.violet },
  formRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  savedItem: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: 12, gap: 8 },
  savedHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  savedTitle: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  savedMeta: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  removeText: { fontFamily: fonts.bold, fontSize: 8, color: colors.coral },
  languageGrid: { flexDirection: 'row', gap: 8 },
  language: { flex: 1, height: 70, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  languageActive: { borderColor: colors.violet, backgroundColor: colors.violetSoft },
  languageText: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  editorHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFEFF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploader: {
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploaderEmpty: {
    height: 160,
    backgroundColor: '#FAF9FC',
    borderWidth: 2,
    borderColor: '#E7E4EF',
    borderStyle: 'dashed',
  },
  uploaderFilled: {
    height: 200,
    backgroundColor: colors.ink,
  },
  uploaderEmptyContent: {
    alignItems: 'center',
    gap: 6,
  },
  uploaderIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  uploaderEmptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.ink,
  },
  uploaderEmptySub: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.muted,
  },
  uploaderImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  uploadPill: {
    position: 'absolute',
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15,15,20,0.72)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  uploadText: { fontFamily: fonts.bold, fontSize: 10, color: colors.white },
  performance: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: 14, paddingVertical: 12, marginVertical: 10 },
  performanceItem: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.line },
  performanceValue: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.ink },
  performanceLabel: { fontFamily: fonts.bold, fontSize: 7, color: colors.muted, marginTop: 3 },
  msgHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  msgAvatar: { width: 46, height: 46, borderRadius: 16 },
  msgRecipient: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.ink },
  msgSub: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 2 },
  msgQuickChannels: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  msgChannelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.violetSoft,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  msgChannelWa: { backgroundColor: '#E8F8F5' },
  msgChannelText: { fontFamily: fonts.bold, fontSize: 11, color: colors.violet },
  msgChip: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  msgChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  msgChipText: { fontFamily: fonts.medium, fontSize: 10, color: colors.ink },
  msgChipTextActive: { color: colors.white },
  msgHistory: { gap: 6, marginBottom: 14 },
  msgBubble: { maxWidth: '82%', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  msgBubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.violet, borderBottomRightRadius: 4 },
  msgBubbleTheirs: { alignSelf: 'flex-start', backgroundColor: colors.violetSoft, borderBottomLeftRadius: 4 },
  msgBubbleText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  msgBubbleTime: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  reviewStarsWrap: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, paddingVertical: 14, ...softShadow },
  reviewScoreLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink, marginTop: 4 },
})
