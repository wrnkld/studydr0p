/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'studydrop'
const SITE_URL = 'https://studydrop.app'

interface WelcomeEmailProps {
  name?: string
}

const WelcomeEmail = ({ name }: WelcomeEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head>
      <style>{`@font-face { font-family: 'Archivo'; font-style: normal; font-weight: 900; src: url('https://fonts.gstatic.com/s/archivo/v25/k3k6o8UDI-1M0wlSV9XAw6lQkqWY8Q82sJaRE-NWIDdgffTTnTRp8A.ttf') format('truetype'); }`}</style>
    </Head>
    <Preview>Make your first study in under 5 minutes.</Preview>
    <Body style={body}>
      <Container style={container}>
        <Text style={wordmark}>{SITE_NAME}</Text>
        <Text style={text}>Hey{name ? ` ${name}` : ''},</Text>
        <Text style={text}>
          Surveys, card sorts, tree tests and first-click tests. Free, no limits.
        </Text>
        <Button href={`${SITE_URL}/studies/new`} style={button}>Make a study</Button>
        <Text style={exampleText}>
          <Link href={`${SITE_URL}/examples/weeknight`} style={exampleLink}>Or explore the example study</Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: WelcomeEmail,
  subject: `Welcome to ${SITE_NAME}`,
  displayName: 'Welcome',
  previewData: { name: 'Jane' },
} satisfies TemplateEntry

const body = { backgroundColor: '#F7F6F2', color: '#000000', margin: '0', fontFamily: 'Arial, sans-serif' }
const container = {
  maxWidth: '560px',
  margin: '0 auto',
  padding: '40px 24px',
  boxSizing: 'border-box' as const,
  fontSize: '16px',
}
const wordmark = { fontFamily: "'Archivo', Arial, sans-serif", fontWeight: 900 as const, fontSize: '24px', lineHeight: '1.2', color: '#000000', margin: '0 0 24px' }
const text = { lineHeight: '1.6', color: '#000000', margin: '0 0 16px' }
const button = { backgroundColor: '#FF5A1F', color: '#000000', border: '2px solid #000000', boxShadow: '2px 2px 0 #000000', borderRadius: '0', padding: '10px 16px', fontSize: '16px', fontWeight: 600 as const, textDecoration: 'none', marginTop: '8px' }
const exampleText = { margin: '20px 0 0', fontSize: '14px', lineHeight: '1.5' }
const exampleLink = { color: '#666666', textDecoration: 'underline' }
