import * as ImagePicker from 'expo-image-picker'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { Button, Field, Icon, Progress } from '../../components/ui'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'

const PROFESSIONS = ['Barber', 'Hairdresser', 'Nail artist', 'Mechanic']

export default function ProSetupScreen() {
  const { createPro, currentUser, authenticated, openLogin, hasPro, pro, showToast } = useStore()
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [profession, setProfession] = useState(PROFESSIONS[0])
  const [business, setBusiness] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState(currentUser?.phone || '')
  const [serviceName, setServiceName] = useState('')
  const [serviceMinutes, setServiceMinutes] = useState('45')
  const [servicePrice, setServicePrice] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Someone who already has a business goes straight to it.
  useEffect(() => {
    if (hasPro) router.replace('/pro' as never)
  }, [hasPro, router])

  const pickPhoto = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!permission.granted) {
          showToast('Photo access is needed to add a portfolio image')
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
      setPhoto(
        asset.base64
          ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
          : asset.uri,
      )
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open photos')
    }
  }

  const next = () => {
    if (step === 1 && (!business.trim() || !location.trim())) {
      showToast('Add your business name and location')
      return
    }
    if (step === 2) {
      if (!serviceName.trim()) {
        showToast('Add at least one service')
        return
      }
      if (!(Number(servicePrice) > 0)) {
        showToast('Enter a price for your service')
        return
      }
    }
    setStep(step + 1)
  }

  const finish = async () => {
    if (saving || pro) return
    if (!authenticated) {
      openLogin('proOnboarding')
      showToast('Create an account to publish your business')
      return
    }
    setSaving(true)
    const minutes = Math.max(5, Number.parseInt(serviceMinutes, 10) || 30)
    await createPro({
      business_name: business.trim(),
      owner_name: currentUser?.fullName,
      profession,
      address: location.trim(),
      phone: phone.trim() || undefined,
      portfolio_image: photo || undefined,
      services: [
        {
          name: serviceName.trim(),
          duration: `${minutes} min`,
          price: Number(servicePrice) || 0,
        },
      ],
    })
    setSaving(false)
  }

  return (
    <Screen
      nav={false}
      topBar={false}
      bottomInset={24}
      header={
        <>
          <View style={styles.topbar}>
            <Pressable
              onPress={() =>
                step > 1 ? setStep(step - 1) : router.replace('/account')
              }
              style={styles.backBtn}
            >
              <Icon name="back" size={22} />
            </Pressable>
            <Text style={styles.topTitle}>Create pro profile</Text>
            <View style={{ width: 46 }} />
          </View>
          <Progress value={step * 33.3} />
        </>
      }
      contentStyle={{ paddingHorizontal: 18, paddingTop: 26 }}
    >
      <Text style={styles.eyebrow}>STEP {step} OF 3</Text>
      <Text style={styles.title}>
        {step === 1
          ? 'Tell us about your work'
          : step === 2
            ? 'Set up your business'
            : 'Your page is ready'}
      </Text>
      <Text style={styles.subtitle}>
        {step === 1
          ? 'Choose your profession and public identity.'
          : step === 2
            ? 'Add availability, services, and portfolio.'
            : 'Share your personal link or QR code.'}
      </Text>

      {step === 1 ? (
        <View style={{ gap: 12 }}>
          <Text style={styles.label}>PROFESSION</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {PROFESSIONS.map((item) => (
              <Pressable
                key={item}
                onPress={() => setProfession(item)}
                style={[styles.option, profession === item && styles.optionActive]}
              >
                <Text
                  style={[styles.optionText, profession === item && { color: colors.white }]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Field
            label="BUSINESS NAME"
            placeholder="e.g. Studio Amir"
            value={business}
            onChangeText={setBusiness}
          />
          <Field
            label="ADDRESS"
            placeholder="Street, City"
            value={location}
            onChangeText={setLocation}
          />
          <Field
            label="PHONE (OPTIONAL)"
            placeholder="+216 20 000 000"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: 12 }}>
          <Field
            label="FIRST SERVICE"
            placeholder="e.g. Signature fade"
            value={serviceName}
            onChangeText={setServiceName}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field
                label="DURATION (MIN)"
                value={serviceMinutes}
                onChangeText={setServiceMinutes}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="PRICE (DT)"
                placeholder="35"
                value={servicePrice}
                onChangeText={setServicePrice}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
          <Text style={styles.footnote}>
            Default hours: Monday–Saturday, 09:00–19:00. Change them anytime in the Hours tab.
          </Text>
          <Pressable onPress={pickPhoto} style={styles.uploader}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.uploaderImage} />
            ) : (
              <>
                <View style={styles.uploadIcon}>
                  <Icon name="camera" size={22} color={colors.violet} />
                </View>
                <Text style={styles.uploadText}>Add a portfolio photo</Text>
                <Text style={styles.uploadHint}>Optional · JPG or PNG</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.linkCard}>
          <View style={styles.qr}>
            <Text style={styles.qrLetter}>R</Text>
          </View>
          <Text style={styles.link}>
            ravoo.app/
            {(business || 'your-shop')
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')}
          </Text>
          <Text style={styles.linkText}>
            Publish to make your booking page live and ready to share.
          </Text>
          <View style={styles.readyRow}>
            {['Profile', 'Services', 'Hours', 'Portfolio'].map((item) => (
              <View key={item} style={styles.readyChip}>
                <Icon name="check" size={12} color={colors.green} />
                <Text style={styles.readyText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <Button
        label={step < 3 ? 'Continue' : authenticated ? 'Publish my business' : 'Sign in to publish'}
        icon="arrow"
        wide
        loading={saving}
        style={{ marginTop: 22 }}
        onPress={() => (step < 3 ? next() : void finish())}
      />
      <View style={{ paddingTop: 14, alignItems: 'center' }}>
        <Text style={styles.footnote}>
          You can change everything later from your profile.
        </Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  topbar: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  topTitle: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.2, color: colors.violet },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 25,
    letterSpacing: -0.6,
    color: colors.ink,
    marginTop: 8,
  },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19, color: colors.muted, marginTop: 7, marginBottom: 22 },
  label: { fontFamily: fonts.extrabold, fontSize: 9, letterSpacing: 0.4, color: colors.muted },
  option: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  optionActive: { backgroundColor: colors.ink },
  optionText: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  uploader: {
    height: 190,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  uploaderImage: { width: '100%', height: '100%' },
  uploadIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  uploadText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  uploadHint: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 4 },
  linkCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: 22,
    alignItems: 'center',
    ...softShadow,
  },
  qr: {
    width: 96,
    height: 96,
    borderRadius: 22,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  qrLetter: { fontFamily: fonts.extrabold, fontSize: 46, color: colors.white, fontStyle: 'italic' },
  link: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  linkText: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 6, textAlign: 'center' },
  readyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'center', marginTop: 16 },
  readyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  readyText: { fontFamily: fonts.bold, fontSize: 8, color: colors.green },
  footnote: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, textAlign: 'center' },
})
