Pod::Spec.new do |s|
  s.name           = 'PadMidi'
  s.version        = '1.0.0'
  s.summary        = 'CoreMIDI input for drum pads'
  s.description    = 'Receives note-on messages from USB and Bluetooth MIDI controllers'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
    
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreMIDI', 'CoreAudioKit'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
